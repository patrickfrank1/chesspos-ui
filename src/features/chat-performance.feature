Feature: Chat streaming performance

  Scenario: Keep collapsed activity content unmounted
    Given a collapsed activity group with markdown content
    Then the activity content is not rendered
    When I open the activity group
    Then the activity content is rendered

  Scenario: Throttle markdown updates while streaming
    Given a markdown block streaming the text "first"
    When the streamed text changes to "second"
    Then the markdown still shows "first"
    When the throttle interval elapses
    Then the markdown shows "second"
    When the stream finishes with "third"
    Then the finished markdown shows "third"

  Scenario: Summarise grouped activity
    Given an activity group with 2 reasoning steps and 1 engine analysis
    Then the activity summary says "2 reasoning steps, 1 engine analysis"

  Scenario: Keep an open activity group open when more activity arrives
    Given an open activity group with one reasoning step
    When another reasoning step is added
    Then the activity group is still open
