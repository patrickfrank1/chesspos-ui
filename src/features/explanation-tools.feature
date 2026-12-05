@e2e
Feature: Explanation tools

  Scenario: Render a mini board from a tool call
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a board tool call and then a markdown reply
    When I open the Explanations tab
    And I send "Show me the board"
    Then the chat renders a mini board
    And the chat renders markdown
    And the follow-up chat request contains the board output

  Scenario: Query motifs with a tool
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a motif tool call and then a reply
    When I open the Explanations tab
    And I send "What are the motifs?"
    Then the chat shows the tool result "Motif summary"
    And the follow-up chat request contains "Key motif facts"

  Scenario: Analyse an arbitrary position with a tool
    Given the home page is open
    And the workspace has rendered
    And the chat API returns an analysis tool call and then a reply
    When I open the Explanations tab
    And I send "Analyse the queen versus king position"
    Then the chat shows the tool result "Engine analysis"
    And the follow-up chat request contains "Engine evaluation"
    And the follow-up chat request contains "Line 1"
