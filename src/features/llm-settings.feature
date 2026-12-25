Feature: LLM settings

  Scenario: Use safe defaults
    Given no saved LLM settings
    When the LLM settings are loaded
    Then the provider is "openai"
    And the model is "gpt-4o-mini"
    And the settings have no engine override
    And the system prompt is not empty

  Scenario: Keep coach answer style rules in the default prompt
    Given no saved LLM settings
    When the LLM settings are loaded
    Then the system prompt tells the coach to write signed scores only
    And the system prompt forbids internal motif citations

  Scenario: Ignore legacy engine settings
    Given saved LLM settings with an unknown provider and legacy engine settings
    When the settings are normalized
    Then the provider is "openai"
    And the settings have no engine override

  Scenario: Upgrade an old default prompt
    Given saved LLM settings with the old default prompt
    When the settings are normalized
    Then the prompt is the current default

  Scenario: Keep the API key out of persisted settings
    Given LLM settings
    When the settings are saved
    Then the stored JSON has no API key

  Scenario: Persist and delete the API key
    Given no saved API key
    When the API key "sk-test" is saved
    Then the loaded API key is "sk-test"
    And the key store is not empty
    When the stored API key is cleared
    Then the key store is empty

  Scenario: Offer provider defaults
    Given the provider "deepseek"
    Then the default model is "deepseek-v4-flash"
    And the default base URL is "https://api.deepseek.com"

  Scenario: Use a custom provider default
    Given the provider "custom"
    Then the default model is ""
    And the default base URL is ""
