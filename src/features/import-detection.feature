Feature: Import detection

  Scenario: Detect a FEN
    Given the import text "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    When the import kind is detected
    Then the import kind is "fen"

  Scenario: Detect a PGN
    Given the import text "1. e4 e5 2. Nf3 Nc6"
    When the import kind is detected
    Then the import kind is "pgn"

  Scenario: Detect a PGN with a header
    Given the import text '[Event "Casual game"] 1. e4 e5'
    When the import kind is detected
    Then the import kind is "pgn"

  Scenario: Treat other text as a FEN
    Given the import text "not-a-fen"
    When the import kind is detected
    Then the import kind is "fen"

  Scenario: Detect empty input
    Given the import text ""
    When the import kind is detected
    Then the import kind is "empty"
