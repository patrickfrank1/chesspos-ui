@e2e
Feature: In-app debug session

  Scenario: The debug button starts and stops a recording
    Given the home page is open
    And the workspace has rendered
    And the debug recorder uses a synthetic screen
    When I start the debug session
    And the debug recorder captures at least 2 frames
    And I stop the debug session
    Then the debug session saved at least 2 screenshots
