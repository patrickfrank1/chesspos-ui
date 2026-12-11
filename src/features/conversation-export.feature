Feature: Conversation HTML export

  Scenario: Export a conversation as a standalone document
    Given a conversation with a user question and a coach answer
    When the conversation is exported as HTML
    Then the HTML is a complete standalone document
    And the HTML contains the user question
    And the HTML contains the coach answer
    And the HTML has no external stylesheet or script references

  Scenario: Include reasoning, tools and boards
    Given a conversation with reasoning, a tool result and a rendered board
    When the conversation is exported as HTML
    Then the HTML includes the reasoning as a collapsible frame
    And the HTML includes the tool result as a collapsible frame
    And the HTML includes an inline board with the FEN "4k3/8/8/8/8/8/8/3QK3 w - - 0 1"
    And the HTML places the board after the answer text

  Scenario: Sanitize markdown
    Given a conversation with a script element in the answer
    When the conversation is exported as HTML
    Then the exported HTML does not contain a script element
