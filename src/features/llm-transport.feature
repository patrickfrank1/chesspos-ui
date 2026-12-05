Feature: Resilient LLM transport

  Scenario: Use the server proxy when it streams
    Given a server transport that returns a stream
    When the resilient transport sends a message
    Then the server transport was used
    And the direct transport was not used

  Scenario: Fall back when the proxy is missing
    Given a server transport that reports the proxy is unavailable
    And a direct transport that returns a stream
    When the resilient transport sends a message
    Then the direct transport was used
    And the fallback callback was called

  Scenario: Propagate a provider error
    Given a server transport that throws a provider error
    When the resilient transport sends a message
    Then the provider error is propagated

  Scenario: Resolve an environment key for the default endpoint
    Given an environment key for OpenAI
    When the key is resolved for the OpenAI default endpoint
    Then the environment key is returned

  Scenario: Refuse an environment key for an unrelated endpoint
    Given an environment key for OpenAI
    When the key is resolved for an unrelated custom endpoint
    Then no environment key is returned

  Scenario: Allow an environment key for the configured endpoint
    Given an environment key for OpenAI
    When the key is resolved for the configured custom endpoint
    Then the environment key is returned

  Scenario: Prefer a user key
    Given an environment key for OpenAI
    When the key is resolved with a user key
    Then the user key is returned
