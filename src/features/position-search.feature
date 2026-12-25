Feature: Position search state

  Scenario: Scope search records to a board and position
    Given a search store
    When I record a physical search for "fen-a" on board "board-1"
    Then board "board-1" has a search record for "fen-a"
    But board "board-2" has no search record for "fen-a"
    And board "board-1" has no search record for "fen-b"

  Scenario: Record a physical search from the search tool
    Given a coach conversation with a search tool executor
    And a search service returning matches for the starting position
    When the search tool searches the physical position for 5 results
    Then the search service was asked for "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" with limit 5
    And the tool result lists 1 match
    And the physical search store has 1 record for the starting position

  Scenario: Record a virtual board search in the conversation
    Given a coach conversation with a search tool executor
    And a search service returning matches for a virtual position
    And a virtual board at the position after "e4"
    When the search tool searches the virtual board
    Then the search service was asked for the virtual board position
    And the virtual board has 1 search record
    And the physical search store has no record

  Scenario: Reject a search on another conversation's virtual board
    Given two coach conversations each with a search tool executor
    And the first conversation has a virtual board
    When the second search executor searches the first virtual board
    Then the search request is rejected as unknown

  Scenario: Report an unavailable search service
    Given a coach conversation with a search tool executor without a search service
    When the search tool searches the physical position
    Then the search request fails as not available yet
