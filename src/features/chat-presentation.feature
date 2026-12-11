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

  Scenario: Group consecutive activity
    Given a message with reasoning, a tool call and answer text
    When the message is split into display segments
    Then the first segment is an activity group with 2 entries
    And the answer text follows the activity group

  Scenario: Start a new activity group after answer text
    Given a message with reasoning, answer text and more reasoning
    When the message is split into display segments
    Then there are 2 activity groups

  Scenario: Keep stable keys across streaming snapshots
    Given two snapshots of a message with reasoning, a tool call and text
    When both snapshots are split into display segments
    Then the segment keys are identical

  Scenario: Keep keys unique when reasoning ids repeat
    Given a message with two reasoning parts sharing an id
    When the message is split into display segments
    Then the activity entry keys are unique
