Feature: Chat message presentation

  Scenario: Put rendered boards after the answer text
    Given a message with reasoning, a board tool call and answer text
    When the message parts are ordered for display
    Then the reasoning is first
    And the answer text is before the board

  Scenario: Keep tool calls before the answer text
    Given a message with a motif tool call and answer text
    When the message parts are ordered for display
    Then the motif tool call is before the answer text
