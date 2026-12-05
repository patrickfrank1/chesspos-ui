Feature: Engine download

  Scenario: Report the download progress
    Given a WebAssembly file in two chunks of 50 bytes
    When the engine file is downloaded
    Then the download starts at 0 percent
    And the download reaches 50 percent
    And the download finishes at 100 percent
    And the engine file is handed over as a blob

  Scenario: There is no percentage without a size
    Given a download with no known size
    When the progress is shown
    Then there is no percentage

  Scenario: Call the global fetch with its receiver
    Given a global fetch which records its receiver
    When the engine file is downloaded without overrides
    Then fetch is called with the global receiver
