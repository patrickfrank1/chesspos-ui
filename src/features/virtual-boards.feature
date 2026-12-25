Feature: Virtual boards

  Scenario: Create and evolve a virtual board in a conversation
    Given a coach conversation with an analysis tool executor
    When the virtual board starts from the current position and plays "e4"
    Then the conversation has 1 virtual board
    And the virtual board is at the position after "e4"
    When the virtual board plays "e5" on that virtual board
    Then the virtual board is at the position after "e4" and "e5"
    And the virtual board remembers 2 positions

  Scenario: Analyse a virtual board with search overrides
    Given a coach conversation with an analysis tool executor
    And a virtual board at the position after "e4"
    And analysis settings with depth 12 and 1 lines
    When the analysis tool analyses the virtual board at depth 15 with 2 lines
    Then the engine request used engine "lite", depth 15 and 2 lines
    And the virtual board has 1 analysis record
    And the physical board has no analysis record
    And the physical board is still at the starting position

  Scenario: A physical analysis still records on the physical board
    Given a coach conversation with an analysis tool executor
    And analysis settings with depth 12 and 1 lines
    When the analysis tool analyses the current physical position
    Then the physical board has a coach analysis record for the starting position

  Scenario: Reject another conversation's virtual board
    Given two coach conversations each with an analysis tool executor
    And the first conversation has a virtual board
    When the second executor analyses the first conversation's virtual board
    Then the virtual board request is rejected as unknown

  Scenario: Reset disposes the conversation's virtual boards
    Given a coach conversation with an analysis tool executor
    And a virtual board at the position after "e4"
    When the coach conversation is reset
    Then the conversation has 0 virtual boards
    And the executor can no longer use that virtual board
