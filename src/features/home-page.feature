@e2e
Feature: Home page layout

  Scenario: The board fills the left half
    Given the home page is open
    When the layout has rendered
    Then the board is in the left half
    And the right half shows the Analysis tab

  Scenario: The divider resizes the board
    Given the home page is open
    When the layout has rendered
    And I drag the divider to the left
    Then the board is narrower than before
