Feature: Position search client

  Scenario: Send a position search request
    Given a search client backed by a fake fetch
    When I search for the starting position
    Then the client posts the request to the search proxy
    And the client returns the parsed response

  Scenario: Report a backend problem response
    Given a search client returning a validation problem
    When I search for the starting position
    Then the search fails with a typed API error
    And the API error includes the problem fields

  Scenario: Report an unavailable search service
    Given a search client whose fetch fails
    When I search for the starting position
    Then the search fails with an unavailable error

  Scenario: Load every steering vector page
    Given a search client with two steering catalogue pages
    When I load the steering catalogue
    Then the catalogue contains both steering vectors

  Scenario: Forward a search through the server proxy
    Given a server proxy with a base URL and API key
    When the proxy forwards a search request
    Then the upstream request uses the bearer key
    And the upstream request targets the v1 search path
    And the proxy returns the upstream response

  Scenario: Reject an unsupported proxy path
    Given a server proxy with a base URL
    When the proxy receives an unsupported path
    Then the proxy returns 404

  Scenario: Reject a proxy request without configuration
    Given a server proxy without a base URL
    When the proxy forwards a search request
    Then the proxy returns 503
