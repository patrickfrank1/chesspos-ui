Feature: Debug display capture

  Scenario: Capture the current tab
    When the debug display-media options are built
    Then they prefer the current tab
    And they include the current browser surface
    And they request video at 4 frames per second
    And they do not request audio
