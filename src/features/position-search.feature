Feature: Position search state and coach tool

  Scenario: Scope search records to a board and position
    Given a search store
    When I record a physical search for "fen-a" on board "board-1"
    Then board "board-1" has a search record for "fen-a"
    But board "board-2" has no search record for "fen-a"
    And board "board-1" has no search record for "fen-b"

  Scenario: Record a full physical search from the search tool
    Given a coach conversation with a full search tool executor
    And a search service returning game matches for the starting position
    When the search tool searches the physical position with a full request
    Then the search service was asked for the full request
    And the tool result lists the ranked game match with its scores and motifs
    And the physical search store has 1 coach record for the starting position

  Scenario: Use backend defaults for omitted coach search parameters
    Given a coach conversation with a full search tool executor
    And a search service returning game matches for the starting position
    When the search tool searches the physical position with only a limit
    Then the search service was asked for backend defaults with limit 5

  Scenario: Record a virtual board search in the conversation
    Given a coach conversation with a full search tool executor
    And a search service returning game matches for the virtual position
    And a virtual board at the position after "e4"
    When the search tool searches the virtual board
    Then the search service was asked for the virtual board position
    And the virtual board has 1 search record
    And the physical search store has no record

  Scenario: Reject a search on another conversation's virtual board
    Given two coach conversations each with a full search tool executor
    And the first conversation has a virtual board
    When the second search executor searches the first virtual board
    Then the search request is rejected as unknown

  Scenario: Time out a coach search that never completes
    Given a coach conversation with a hanging search service and a 10 ms search timeout
    When the search tool searches the physical position with a timeout
    Then the search request fails as timed out
    And the search request was aborted
    And the physical search store has no record for the starting position

  Scenario: Stop an in-flight coach search
    Given a coach conversation with a hanging search service
    When I start the search tool and stop the executor
    Then the search request is aborted

  Scenario: Reject an exact coach search
    Given a coach conversation with a full search tool executor
    And a search service returning game matches for the starting position
    When the search tool requests an exact search
    Then the search request is rejected as too expensive
    And the search service was not called

  Scenario: Report an unavailable search service
    Given a coach conversation with a full search tool executor without a search service
    When the search tool searches the physical position
    Then the search request fails as not available yet

  Scenario: Find steering vectors for the coach
    Given a coach conversation with a search catalogue service
    When the coach searches the steering catalogue for "fork"
    Then the catalogue result lists the fork steering vector
    And the catalogue result hides unrelated steering vectors
