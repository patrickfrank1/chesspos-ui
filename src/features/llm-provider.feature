Feature: LLM provider integration

  Scenario: Call an OpenAI-compatible provider
    Given a local OpenAI-compatible server
    When the custom provider generates text
    Then the reply is "Hello from the mock"
    And the request used the configured API key

  Scenario: Require a base URL for the custom provider
    Given a custom provider without a base URL
    When the model is created
    Then it reports that a base URL is required
