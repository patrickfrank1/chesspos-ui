Feature: Setup position

  Scenario: Place and remove a piece
    Given an empty setup position
    When I place a black knight on d5
    Then the setup position shows a black knight on d5
    When I remove the piece on d5
    Then the setup position shows no piece on d5

  Scenario: Move a piece
    Given an empty setup position
    When I place a white rook on a1
    And I move the piece from a1 to h1
    Then the setup position shows a white rook on h1
    And the setup position shows no piece on a1

  Scenario: Set the side to move
    Given an empty setup position
    When I set the side to move to black
    Then the setup position has black to move

  Scenario: Set castling rights
    Given the starting setup position
    When I keep only the "Kk" castling rights
    Then the setup position has castling rights "Kk"

  Scenario: Clear and restore the starting position
    Given the starting setup position
    When I clear the setup position
    Then the setup position shows no piece on e1
    When I restore the starting position
    Then the setup position shows a white king on e1

  Scenario: Reject a position without kings
    Given an empty setup position
    When the setup position is validated
    Then the setup position is invalid
    And the setup error is "Invalid FEN: missing white king"
