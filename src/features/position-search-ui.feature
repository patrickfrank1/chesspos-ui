Feature: Position search tab UI

  Scenario: Search the current physical position
    Given a search panel for the starting position
    And a search service returning a game match
    When I start the position search
    Then the search service receives the simple hybrid request for the current position
    And the Search tab shows the result card
    And the Search tab shows the coach source marker only for coach records

  Scenario: Show a coach search in the Search tab
    Given a search panel with a stored coach search for the starting position
    When the Search tab is rendered
    Then the Search tab shows the result card
    And the Search tab marks the result as a coach search

  Scenario: Hide search while editing setup
    Given a search panel in setup mode
    When the Search tab is rendered
    Then the Search tab asks the user to finish setup
    And the search button is disabled

  Scenario: Hide advanced settings until expert mode
    Given a search panel for the starting position
    When I open the search settings
    Then the expert mode control is visible
    And the candidate limit control is hidden
    When I turn on expert mode
    Then the candidate limit control is visible
    And the motif concept picker is visible
    And the steering concept picker is visible
    And the metadata filters are visible

  Scenario: Select motifs and steering vectors in expert mode
    Given a search panel for the starting position with a steering catalogue
    When I open the search settings
    And I turn on expert mode
    And I add the motif "TAC-14"
    And I add the steering vector "Fork"
    And I set the steering strength to "-1.5"
    And I apply the search settings
    Then the saved search settings include motif "TAC-14" with weight 1
    And the saved search settings include steering "theme:fork" with strength "-1.5"

  Scenario: Open a result on a new board
    Given a search panel with a stored search result for the starting position
    When I open the result on a new board
    Then a new board is requested with the matched FEN

  Scenario: Report a failed search
    Given a search panel for the starting position
    And a search service that fails
    When I start the position search
    Then the Search tab shows the search error

  Scenario: Show search results in a responsive board grid
    Given a search panel with a stored search result for the starting position
    When the Search tab is rendered
    Then the search results use a responsive grid
    And each result uses the shared chess board in the full card width
    And the result does not show the FEN
    And the result does not list motifs

  Scenario: Time out a hanging position search
    Given a search panel for the starting position with a hanging search service and a 10 ms timeout
    When I start the position search
    Then the Search tab shows the search timeout error
    And the search button is enabled again

  Scenario: Keep mode and games controls compact on one line
    Given a search panel for the starting position
    When the Search tab is rendered
    Then mode and games controls are in one inline row

  Scenario: Do not show the query FEN in the search panel
    Given a search panel for the starting position
    When the Search tab is rendered
    Then the search panel does not show the query FEN

  Scenario: Do not show results for another position
    Given a search panel for a moved position with a stored search for the starting position
    When the Search tab is rendered
    Then no result card is shown
    And the Search tab shows the empty search message
