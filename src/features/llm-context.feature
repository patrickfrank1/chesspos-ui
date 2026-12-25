Feature: LLM position context

  Scenario: Describe a position without engine output
    Given the starting position with no engine analysis
    When the position context is built
    Then the context has the starting FEN
    And the formatted context says no engine analysis was available
    And the formatted context contains the key motif facts
    And the formatted context contains structured motif features

  Scenario: Instruct the coach to translate motif citations
    Given the starting position with no engine analysis
    When the position context is formatted
    Then the formatted context says not to cite motif ids or raw feature values

  Scenario: Include the engine evaluation
    Given the starting position with an engine line
    When the position context is formatted
    Then the formatted context includes the engine name
    And the formatted context includes the score "+0.34"
    And the formatted context includes the line "e2e4 e7e5"
    And the formatted context includes the raw output "< info depth 20 score cp 34 pv e2e4 e7e5"

  Scenario: Convert a Black-to-move engine score to White's point of view
    Given the Black-to-move position with an engine line score cp 34
    When the position context is formatted
    Then the formatted context includes the score "-0.34"
    And the formatted context includes the raw output "< info depth 20 score cp -34 pv e2e4 e7e5"
    And the formatted context says scores are from White's point of view

  Scenario: Format a move history from White
    Given the root FEN with White to move and move number 1
    When the move history is formatted from "e4 e5 Nf3"
    Then the move history reads "1. e4 e5 2. Nf3"

  Scenario: Format a move history from Black
    Given the root FEN with Black to move and move number 5
    When the move history is formatted from "c5 Nf3"
    Then the move history reads "5... c5 6. Nf3"

  Scenario: Include earlier positions for follow-ups
    Given the starting position with an earlier position in the chat
    When the position context is formatted
    Then the formatted context lists the earlier FEN

  Scenario: Describe every motif feature
    Given the starting position with no engine analysis
    When the position context is formatted
    Then the formatted context lists every motif feature
    And the formatted context describes "MAT-06" as "C has ≥2 bishops"
    And the formatted context includes the zero value for "PAW-01"
    And the formatted context labels the components of "MAT-05" as "pawn, knight, bishop, rook, queen, king"
