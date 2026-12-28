Feature: Position search settings

  Scenario: Default simple search settings
    Given default position search settings
    When I build a search request for the starting position
    Then the request searches for 10 games
    And the request groups by game
    And the request uses hybrid reranking
    And the request uses a candidate limit of 500
    And the request includes active query motifs with weight 1
    And the request uses piece strength 1

  Scenario: Simple exact mode disables reranking
    Given default position search settings in exact mode
    When I build a search request for the starting position
    Then the request uses exact vector search
    And the request has no motif reranking
    And the request has no steering

  Scenario: Simple ANN mode disables exact search and reranking
    Given default position search settings in ann mode
    When I build a search request for the starting position
    Then the request uses ANN retrieval
    And the request has no motif reranking
    And the request has no piece reranking

  Scenario: Expert mode exposes every search option
    Given expert position search settings
    When I build a search request for the starting position
    Then the request uses the configured expert options
    And the request includes the configured steering vectors
    And the request includes the configured filters

  Scenario: Normalize persisted settings
    Given persisted position search settings with invalid values
    When the settings are loaded
    Then the invalid values are replaced with safe defaults
    And the valid values are kept

  Scenario: Active query motifs are selected automatically
    Given a position with active motifs
    When I build a hybrid search request for that position
    Then the request includes the active motifs with weight 1
    And the request includes the explicitly downweighted motif
