Feature: Board lifecycle

  Scenario: Reopening a closed board restores its virtual boards
    Given a workspace with a virtual board on the active board
    When I close the active board
    And I reopen the most recently closed board
    Then the active board has 1 virtual board

  Scenario: Evicting a closed board disposes its virtual boards
    Given a workspace with room for 1 closed board and a virtual board on the active board
    When I open and close two more boards in turn
    Then the first board has 0 virtual boards
