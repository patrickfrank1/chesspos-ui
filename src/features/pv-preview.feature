Feature: Principal variation preview

  Scenario: Preview a move in a line
    Given the starting position
    And the engine line "e2e4 e7e5 g1f3"
    When I preview move 2
    Then the preview is after "e5"
    And the preview has 2 moves

  Scenario: Step through a preview
    Given the starting position
    And the engine line "e2e4 e7e5 g1f3"
    And a preview of move 1
    When I step the preview forward
    Then the preview is after "e5"
    When I step the preview back
    Then the preview is back at "e4"

  Scenario: Keep a preview while the engine deepens the line
    Given the starting position
    And the engine line "e2e4 e7e5"
    And a preview of move 2
    When the engine line becomes "e2e4 e7e5 g1f3"
    Then the preview is still available
    When I step the preview forward
    Then the preview is after "Nf3"

  Scenario: Drop a preview when the engine changes the line
    Given the starting position
    And the engine line "e2e4 e7e5"
    And a preview of move 2
    When the engine line becomes "e2e4 c7c5"
    Then the preview is no longer available

  Scenario: Leaving the preview returns to the position
    Given the starting position
    And the engine line "e2e4 e7e5"
    And a preview of move 1
    When I step the preview back
    Then there is no preview
