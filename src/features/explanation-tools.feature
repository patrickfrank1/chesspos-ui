@e2e
Feature: Explanation tools

  Scenario: Render a key position from a tool call
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a motif tool call, then a board tool call, then a markdown reply
    When I open the Explanations tab
    And I send "Show me the key position after Qd6"
    Then the chat renders a mini board
    And the board uses the shared piece set
    And the board highlights "d1"
    And the board draws an arrow
    And the chat renders markdown that references the board
    And the activity is framed like a tool call
    When I open the activity group
    Then the activity group shows the reasoning trace
    And the board appears after the reply text
    And the reply text appears once
    And the follow-up chat request contains the board FEN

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

  Scenario: Await the running analysis with a tool
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a running analysis tool call and then a reply
    When I open the Explanations tab
    And I send "Analyse this position"
    Then the chat shows the tool result "Engine analysis"
    And the follow-up chat request contains "Engine evaluation"
    And the follow-up chat request contains "Line 1"

  Scenario: Stop after the tool budget is exhausted
    Given the home page is open
    And the workspace has rendered
    And the chat API always returns a tool call
    When I open the Explanations tab
    And I send "Analyse everything"
    Then the chat shows the tool limit notice
    And the follow-up chat request contains "Tool budget"
    And the chat makes at most 11 requests

  Scenario: Show a coach analysis in the Analysis tab
    Given the home page is open
    And the workspace has rendered
    And the chat API returns a running analysis tool call and then a reply
    When I open the Explanations tab
    And I send "Analyse this position"
    Then the chat shows the tool result "Engine analysis"
    When I open the Analysis tab
    Then the analysis shows a principal variation
    And the analysis source is "coach"
