Feature: Motif feature extraction

  Chess positions are described by a deterministic set of motif features.
  The TypeScript extractor mirrors the reference implementation and will be
  supplied to a language model as structured context for explanations.

  Scenario: Expand the motif schema into channels
    Given the default motif schema
    Then the schema has 426 channels
    And the channel names are unique
    And the held-out motifs are the expected ten
    And the motif ids cover every family

  Scenario: Describe every motif
    Given the default motif schema
    Then every motif has a non-empty description

  Scenario: Describe the starting position
    Given the position "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | MAT-01 | White | 0         | 39    |
      | MAT-01 | Black | 0         | 39    |
      | MAT-02 | global| 0         | 0     |
      | MAT-04 | White | 0         | 8     |
      | MAT-05 | White | 0         | 8     |
      | MAT-22 | global| 0         | 30    |
      | STA-01 | global| 0         | 0     |
      | STA-02 | global| 0         | 15    |
      | STA-04 | global| 0         | 0     |
      | KIN-06 | White | 0         | 9     |
      | KIN-08 | White | 0         | 5     |
      | KIN-16 | White | 0         | 1     |
      | KIN-21 | global| 0         | 7     |
      | ACT-01 | White | 0         | 4     |
      | ACT-15 | White | 0         | 16    |
      | ACT-15 | White | 1         | 4     |
      | SPA-14 | White | 0         | 8     |

  Scenario: Detect pawn structure weaknesses
    Given the position "4k3/1p1p1p1P/6p1/8/2P1PP2/P7/P7/4K3 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | PAW-01 | White | 0         | 4     |
      | PAW-01 | Black | 0         | 2     |
      | PAW-03 | White | 0         | 1     |
      | PAW-03 | Black | 0         | 0     |
      | PAW-07 | White | 0         | 1     |
      | PAW-07 | Black | 0         | 0     |
      | PAW-08 | White | 0         | 7     |
      | PAW-12 | White | 0         | 2     |
      | PAW-13 | White | 0         | 0     |
      | PAW-13 | Black | 0         | 1     |
      | PAW-14 | Black | 0         | 2     |
      | PAW-15 | Black | 0         | 2     |
      | PAW-16 | White | 0         | 4     |
      | PAW-16 | Black | 0         | 3     |
      | PAW-17 | White | 0         | 1     |
      | PAW-17 | Black | 0         | 0     |
      | PAW-18 | White | 0         | 1     |
      | PAW-19 | White | 0         | 1     |
      | PAW-21 | White | 0         | 1     |
      | PAW-22 | White | 0         | 1     |
      | PAW-23 | White | 0         | 1     |
      | PAW-25 | White | 0         | 3     |
      | PAW-34 | White | 0         | 2     |
      | END-01 | global| 0         | 8     |
      | STA-04 | global| 0         | 2     |
      | TAC-01 | global| 0         | 13    |

  Scenario: Detect castling, bishop pairs and shield pawns
    Given the position "r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 b kq - 5 4"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | KIN-13 | White | 0         | 3     |
      | KIN-13 | Black | 0         | 2     |
      | KIN-15 | White | 0         | 1     |
      | KIN-15 | Black | 0         | 0     |
      | KIN-16 | White | 0         | 0     |
      | KIN-16 | Black | 0         | 1     |
      | MAT-06 | White | 0         | 1     |
      | MAT-06 | Black | 0         | 1     |
      | MAT-08 | White | 0         | 1     |
      | MAT-08 | White | 1         | 1     |
      | STA-02 | global| 0         | 12    |

  Scenario: Classify endgames
    Given the position "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | MAT-01 | White | 0         | 9     |
      | MAT-01 | Black | 0         | 0     |
      | MAT-02 | global| 0         | 9     |
      | MAT-18 | White | 0         | 1     |
      | MAT-18 | Black | 0         | 0     |
      | END-01 | global| 0         | 1     |
      | END-02 | global| 0         | 1     |
      | END-03 | global| 0         | 0     |
      | END-06 | global| 0         | 1     |
      | STA-08 | global| 0         | 0     |
      | KIN-27 | White | 0         | 4     |
      | KIN-28 | White | 0         | 4     |

  Scenario: Classify a bare opposite-bishops endgame
    Given the position "2b1k3/8/8/8/8/8/8/2B1K3 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | END-01 | global| 0         | 5     |
      | END-02 | global| 0         | 1     |
      | END-04 | global| 0         | 1     |
      | END-07 | global| 0         | 1     |
      | MAT-09 | global| 0         | 1     |
      | MAT-10 | global| 0         | 0     |

  Scenario: Detect checkmate
    Given the position "rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | STA-05 | global| 0         | 1     |
      | STA-06 | global| 0         | 1     |
      | STA-07 | global| 0         | 0     |
      | STA-09 | global| 0         | 1     |
      | TAC-01 | global| 0         | 0     |
      | TAC-23 | global| 0         | 0     |
      | KIN-01 | White | 0         | 1     |
      | KIN-02 | White | 0         | 1     |

  Scenario: Detect stalemate
    Given the position "7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | STA-05 | global| 0         | 0     |
      | STA-06 | global| 0         | 0     |
      | STA-07 | global| 0         | 1     |
      | STA-09 | global| 0         | 1     |
      | TAC-01 | global| 0         | 0     |

  Scenario: Detect mate in one
    Given the position "7k/5Q2/6K1/8/8/8/8/8 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | TAC-04 | global| 0         | 1     |
      | TAC-03 | global| 0         | 6     |
      | STA-06 | global| 0         | 0     |

  Scenario: Detect en passant
    Given the position "rnbqkbnr/1pp1pppp/p7/3pP3/8/8/PPPP1PPP/RNBQKBNR w KQkq d6 0 3"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | STA-03 | global| 0         | 12    |
      | TAC-02 | global| 0         | 2     |
      | TAC-05 | global| 0         | 1     |
      | PAW-07 | White | 0         | 0     |
      | PAW-07 | Black | 0         | 0     |

  Scenario: Detect pins
    Given the position "k3r3/8/8/8/8/8/4N3/4K3 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | LIN-18 | White | 0         | 1     |
      | LIN-19 | White | 0         | 1     |
      | LIN-20 | White | 0         | 0     |
      | KIN-01 | White | 0         | 0     |
      | TAC-08 | White | 0         | 1     |
      | END-05 | global| 0         | 1     |

  Scenario: Detect knight forks
    Given the position "k3r3/2N5/8/8/8/8/8/3K4 b - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | STA-01 | global| 0         | 1     |
      | ACT-14 | White | 0         | 1     |
      | TAC-14 | White | 0         | 1     |
      | TAC-14 | Black | 0         | 0     |
      | KIN-01 | Black | 0         | 1     |
      | KIN-02 | Black | 0         | 1     |

  Scenario: Detect back-rank weakness
    Given the position "4k3/8/8/8/8/8/5PPP/r5K1 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | KIN-30 | White | 0         | 1     |
      | KIN-30 | Black | 0         | 0     |

  Scenario: Detect luft defending the back rank
    Given the position "4k3/8/8/8/8/7P/5PP1/r5K1 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | KIN-30 | White | 0         | 0     |

  Scenario: Detect backward pawns
    Given the position "4k3/8/8/4p3/2P1P3/3P4/1P3P2/4K3 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | PAW-06 | White | 0         | 1     |
      | PAW-06 | Black | 0         | 0     |

  Scenario: Detect a bishop on a clear long diagonal
    Given the position "4k3/8/8/8/8/2B5/8/4K3 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | ACT-25 | White | 0         | 1     |

  Scenario: Reject a bishop on a blocked long diagonal
    Given the position "4k3/8/8/8/3P4/2B5/8/4K3 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | ACT-25 | White | 0         | 0     |

  Scenario: Detect x-ray attacks
    Given the position "4k3/8/8/r7/8/n7/8/R3K3 w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | LIN-22 | White | 0         | 1     |
      | LIN-22 | Black | 0         | 0     |

  Scenario: Detect overloaded defenders
    Given the position "3r2k1/8/8/8/8/3Bb3/3NQ3/7K w - - 0 1"
    When the motif features are extracted
    Then the motif values are:
      | id     | side  | component | value |
      | TAC-17 | White | 0         | 1     |
      | TAC-17 | Black | 0         | 0     |

  Scenario: Match the reference implementation on every channel
    Given the reference motif fixture
    When every fixture position is extracted
    Then every feature matches the reference vector
    And the named motif record describes the starting position
