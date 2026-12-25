Feature: UCI protocol

  Scenario: Parse an info line
    Given the UCI line "info depth 12 seldepth 18 multipv 1 score cp 34 nodes 120000 nps 900000 time 130 pv e2e4 e7e5"
    When the line is parsed
    Then it is an info event at depth 12
    And the score is 34 centipawns
    And the principal variation is "e2e4 e7e5"
    And the search has used 120000 nodes

  Scenario: Read a mate score
    Given the UCI line "info depth 8 multipv 1 score mate -3 pv h7h8q"
    When the line is parsed
    Then the mate distance is -3

  Scenario: Show a centipawn score from White's point of view
    Given a centipawn score of 34
    And it is Black to move
    When the score is shown from White's point of view
    Then it reads "-0.34"

  Scenario: Convert a raw UCI line to White's point of view for Black to move
    Given the UCI line "info depth 12 seldepth 18 multipv 1 score cp 34 wdl 500 400 100 pv e2e4 e7e5"
    And it is Black to move
    When the line is converted to White's point of view
    Then the converted line is "info depth 12 seldepth 18 multipv 1 score cp -34 wdl 100 400 500 pv e2e4 e7e5"

  Scenario: Show a mate score from White's point of view
    Given a mate score of 3
    And it is White to move
    When the score is shown from White's point of view
    Then it reads "M3"

  Scenario: Share the evaluation bar
    Given a centipawn score of 400
    When the white share is computed
    Then the white share is 81 percent

  Scenario: A mate fills the evaluation bar
    Given a mate score of 3
    When the white share is computed
    Then the white share is 100 percent

  Scenario: Read Leela's extra statistics
    Given the UCI line "info depth 10 seldepth 20 multipv 1 score cp 12 nodes 5000 nps 1000 time 500 hashfull 5 tbhits 2 wdl 500 400 100 movesleft 30 eps 0.25 pv e2e4"
    When the line is parsed
    Then the WDL is 500 400 100
    And there are 2 tablebase hits
    And the moves left estimate is 30
    And the EPS is "0.25"

  Scenario: Read the engine options
    Given the UCI line "option name Threads type spin default 1 min 1 max 32"
    When the line is parsed
    Then it is a "Threads" option of type "spin"
    And its range is 1 to 32

  Scenario: Read a best move
    Given the UCI line "bestmove e2e4 ponder e7e5"
    When the line is parsed
    Then it is a best move of "e2e4"
