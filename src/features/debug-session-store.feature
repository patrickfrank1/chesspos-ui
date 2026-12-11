Feature: Debug session storage

  Scenario: Record a debug session
    Given a clean debug session directory
    When a debug session starts with id "session-1"
    And a debug frame is saved at index 1
    And the debug session stops with 1 frame
    Then the session manifest has 1 frame
    And the session directory contains "frame-0001.png"
    And the frames log records frame 1

  Scenario: Reject an invalid session id
    Given a clean debug session directory
    When a debug session starts with id "../escape"
    Then the debug session fails with "Invalid debug session id"

  Scenario: Reject an empty debug frame
    Given a clean debug session directory
    When a debug session starts with id "session-2"
    And an empty debug frame is saved
    Then the debug session fails with "empty or too large"
