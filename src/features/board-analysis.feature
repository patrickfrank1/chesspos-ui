Feature: Board analysis state

  Scenario: Build the engine request from the analysis settings
    Given analysis settings with depth 12 and 2 lines
    And a ready engine for Stockfish lite
    When the board analysis request is built
    Then the request has engine "lite", depth 12 and 2 lines

  Scenario: Analyse the focused position with the configured settings
    Given a workspace board in play mode at the starting position
    And analysis settings with depth 12 and 2 lines
    And a ready engine for Stockfish lite
    When the analysis controller synchronizes for the "analysis" tab
    Then the engine analysed the starting position at depth 12 with 2 lines

  Scenario: Pause analysis in setup mode instead of analysing the draft
    Given a workspace board in setup mode
    And analysis settings with depth 12 and 2 lines
    And a ready engine for Stockfish lite searching
    When the analysis controller synchronizes for the "analysis" tab
    Then the engine is paused
    And the engine was not asked to analyse anything

  Scenario: Only show a preview in the Analysis tab
    Given a board in play mode with a PV preview
    When I resolve the active preview for the "explanations" tab
    Then there is no active preview
    When I resolve the active preview in the "analysis" tab
    Then the active preview is shown
    When I resolve the active preview for the "analysis" tab with different engine lines
    Then the preview is unavailable

  Scenario: Read a live engine analysis for the board position
    Given analysis settings with depth 12 and 2 lines
    And a ready engine showing 1 line for "fen-a"
    When the board analysis is read for "fen-a"
    Then the snapshot contains the live engine line

  Scenario: Fall back to the cached analysis
    Given analysis settings with depth 12 and 2 lines
    And a ready engine showing 1 line for "fen-a"
    And a cached analysis for "fen-b"
    When the board analysis is read for "fen-b"
    Then the snapshot contains the cached engine line
