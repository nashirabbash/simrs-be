*** Settings ***
Library    RequestsLibrary

*** Test Cases ***
Root endpoint returns greeting
    ${response}=    GET    http://localhost:3000/    expected_status=200
    Should Be Equal    ${response.text}    Hello Elysia
