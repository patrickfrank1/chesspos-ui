package ipbanlist

import (
	"bufio"
	"net"
	"net/http"
	"net/netip"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/caddyserver/caddy/v2"
	"github.com/caddyserver/caddy/v2/caddyconfig/caddyfile"
	"github.com/caddyserver/caddy/v2/modules/caddyhttp"
)

func init() {
	caddy.RegisterModule(Matcher{})
}

// Matcher rejects requests whose resolved client IP is listed in a fail2ban
// ban file. It uses Caddy's client_ip value so it works behind Tailscale Funnel.
type Matcher struct {
	Banfile string `json:"banfile,omitempty"`

	mu      sync.RWMutex
	ips     map[string]struct{}
	modTime time.Time
	size    int64
}

// CaddyModule returns the Caddy module information.
func (Matcher) CaddyModule() caddy.ModuleInfo {
	return caddy.ModuleInfo{
		ID:  "http.matchers.ip_banlist",
		New: func() caddy.Module { return new(Matcher) },
	}
}

// Provision loads the initial ban file.
func (m *Matcher) Provision(_ caddy.Context) error {
	return m.refresh()
}

// UnmarshalCaddyfile parses the ban file path.
func (m *Matcher) UnmarshalCaddyfile(d *caddyfile.Dispenser) error {
	d.Next()
	if !d.NextArg() {
		return d.Err("ip_banlist requires a banfile path")
	}
	m.Banfile = d.Val()
	if d.NextArg() {
		return d.Err("ip_banlist accepts only one argument")
	}
	return nil
}

// Match checks whether the resolved client IP is in the ban file.
func (m *Matcher) Match(r *http.Request) bool {
	ip := clientIP(r)
	if ip == "" {
		return false
	}
	if err := m.refresh(); err != nil {
		return false
	}
	m.mu.RLock()
	defer m.mu.RUnlock()
	_, banned := m.ips[ip]
	return banned
}

func (m *Matcher) refresh() error {
	info, err := os.Stat(m.Banfile)
	if err != nil {
		if os.IsNotExist(err) {
			m.mu.Lock()
			m.ips = nil
			m.modTime = time.Time{}
			m.size = 0
			m.mu.Unlock()
			return nil
		}
		return err
	}

	m.mu.RLock()
	unchanged := info.ModTime().Equal(m.modTime) && info.Size() == m.size
	m.mu.RUnlock()
	if unchanged {
		return nil
	}

	file, err := os.Open(m.Banfile)
	if err != nil {
		return err
	}
	defer file.Close()

	ips := make(map[string]struct{})
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" {
			continue
		}
		addr, err := netip.ParseAddr(line)
		if err != nil {
			continue
		}
		ips[addr.String()] = struct{}{}
	}
	if err := scanner.Err(); err != nil {
		return err
	}

	m.mu.Lock()
	m.ips = ips
	m.modTime = info.ModTime()
	m.size = info.Size()
	m.mu.Unlock()
	return nil
}

func clientIP(r *http.Request) string {
	value, ok := caddyhttp.GetVar(r.Context(), caddyhttp.ClientIPVarKey).(string)
	if !ok || value == "" {
		value = r.RemoteAddr
	}
	if host, _, err := net.SplitHostPort(value); err == nil {
		value = host
	}
	value, _, _ = strings.Cut(value, "%")
	if addr, err := netip.ParseAddr(value); err == nil {
		return addr.String()
	}
	return ""
}

var (
	_ caddy.Provisioner            = (*Matcher)(nil)
	_ caddyhttp.RequestMatcher     = (*Matcher)(nil)
	_ caddyfile.Unmarshaler        = (*Matcher)(nil)
)
