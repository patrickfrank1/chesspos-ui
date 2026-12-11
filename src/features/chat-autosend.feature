Feature: Chat tool follow-up

  Scenario: Continue while the last part is a completed tool call
    Given an assistant message whose last part is a completed tool call
    When the chat decides whether to send automatically
    Then the chat should send automatically

  Scenario: Stop after the assistant writes an answer
    Given an assistant message with a completed tool call followed by answer text
    When the chat decides whether to send automatically
    Then the chat should not send automatically

  Scenario: Stop after the tool call fails
    Given an assistant message whose last part is a failed tool call
    When the chat decides whether to send automatically
    Then the chat should send automatically
