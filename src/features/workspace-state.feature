Feature: Workspace physical boards

  Scenario: Start with one board at the standard starting position
    Given a workspace with default board settings
    Then there is 1 open board
    And the active board tab is "Board 1"
    And the active board has the FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"

  Scenario: Create a workspace from the default annotated game
    Given a workspace whose initial board is the default game
    Then the active board has the FEN "b2r3r/k4p1p/p2q1np1/NppP4/3p1Q2/P4PPB/1PP4P/1K1RR3 w - - 1 24"

  Scenario: Create new boards up to the open limit
    Given a workspace with a maximum of 3 open boards
    When I create a new board
    And I create another new board
    Then there are 3 open boards
    And the active board tab is "Board 3"
    And the add board action is unavailable
    When I try to create a new board
    Then there are still 3 open boards

  Scenario: New boards start at the standard starting position
    Given a workspace whose initial board is the default game
    When I create a new board
    Then the active board has the FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    And the active board has 0 moves

  Scenario: Switching boards preserves each board's game and conversation
    Given a workspace with default board settings
    When I play "e4" on the active board
    And I remember the position "fen-after-e4" on the active board
    And I create a new board
    Then the active board has 0 moves
    And the active board has 0 remembered positions
    When I switch to the board tab "Board 1"
    Then the active board has 1 move
    And the active board shows the move "e4"
    And the active board remembers "fen-after-e4"

  Scenario: Switching boards preserves each board's setup draft
    Given a workspace with default board settings
    When I enter setup mode on the active board
    And I clear the setup board on the active board
    And I create a new board
    When I switch to the board tab "Board 1"
    Then the active board is in setup mode
    And the active board has an empty setup position

  Scenario: Switching boards clears a preview
    Given a workspace with default board settings
    When I preview a line on the active board
    And I create a new board
    Then the first board has no preview

  Scenario: Close a board and reopen it from recently closed
    Given a workspace with default board settings
    When I create a new board
    And I play "e4" on the active board
    And I close the active board
    Then there is 1 open board
    And the active board tab is "Board 1"
    And there is 1 recently closed board
    When I reopen the board "Board 2" from the recently closed list
    Then there are 2 open boards
    And the active board is "Board 2"
    And the active board has 1 move

  Scenario: Closing the last board replaces it with a fresh board
    Given a workspace whose initial board is the default game
    When I close the active board
    Then there is 1 open board
    And the active board tab is "Board 2"
    And the active board has the FEN "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    And the active board has 0 moves
    And there is 1 recently closed board

  Scenario: Reopening is blocked at the open board limit
    Given a workspace with a maximum of 2 open boards
    When I create a new board
    And I close the active board
    And I create another new board
    When I try to reopen the board "Board 2" from the recently closed list
    Then there are 2 open boards

  Scenario: Recently closed boards are evicted in least-recently-used order
    Given a workspace with a maximum of 2 closed boards
    When I create and close 3 boards in turn
    Then the recently closed board tabs are "Board 3, Board 2"
    When I try to reopen the board "Board 1" from the recently closed list
    Then there is 1 open board
