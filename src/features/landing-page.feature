@e2e
Feature: Landing page

  Scenario: Visitor sees the welcome message
    Given a visitor opens the landing page
    When the page has loaded
    Then they see the heading "Welcome to SvelteKit"
