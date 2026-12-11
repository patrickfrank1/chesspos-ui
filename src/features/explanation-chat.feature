@e2e
Feature: Explanation chat

  Scenario: The Explanations tab offers a chat
    Given the home page is open
    And the workspace has rendered
    When I open the Explanations tab
    Then the explanation chat is visible
    And the chat input is visible
    And the LLM settings button is visible
    And the engine context card is visible

  Scenario: Send a message and receive a streamed reply
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a streamed reply
    When I open the Explanations tab
    And I send "Explain this position"
    Then the chat shows my message "Explain this position"
    And the chat shows the coach reply "White has a slight space advantage."

  Scenario: Keep the chat when switching tabs
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a streamed reply
    When I open the Explanations tab
    And I send "Explain this position"
    Then the chat shows the coach reply "White has a slight space advantage."
    When I open the Analysis tab
    And I return to the Explanations tab
    Then the chat still shows the coach reply "White has a slight space advantage."

  Scenario: Reset the chat
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a streamed reply
    When I open the Explanations tab
    And I send "Explain this position"
    Then the chat shows the coach reply "White has a slight space advantage."
    When I reset the explanation chat
    Then the chat shows the empty state

  Scenario: Download the conversation as HTML
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a streamed reply
    When I open the Explanations tab
    And I send "Explain this position"
    Then the chat shows the coach reply "White has a slight space advantage."
    When I download the conversation as HTML
    Then the downloaded conversation is a standalone HTML document containing "White has a slight space advantage."
    And the downloaded conversation is a standalone HTML document containing "Current position"

  Scenario: Configure the LLM provider
    Given the home page is open
    And the workspace has rendered
    When I open the Explanations tab
    And I open the LLM settings
    And I choose the "DeepSeek" provider
    And I set the model to "deepseek-chat"
    And I apply the LLM settings
    Then the LLM status shows "DeepSeek · deepseek-chat"

  Scenario: Store and delete the API key locally
    Given the home page is open
    And the workspace has rendered
    When I open the Explanations tab
    And I open the LLM settings
    And I set the API key to "sk-test-secret"
    Then the API key storage notice is visible
    When I apply the LLM settings
    Then localStorage contains "sk-test-secret"
    When I reopen the LLM settings
    And I delete the stored API key
    Then localStorage does not contain "sk-test-secret"
