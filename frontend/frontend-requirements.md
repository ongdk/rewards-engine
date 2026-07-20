# Frontend Requirements

- use tanstack query for data fetching and mutations: follow doc: https://tanstack.com/query/latest/docs/framework/react
- use shadcn ui for components
- use the generated api code from hey-api to make api calls
- for when ever an api is used, refer to the backend code to understand the limitations and constraints of the api

# Pages

## Login Page

self explanatory

## Register Page

self explanatory

## Home Page (aka balance and transaction history page)

path: /

- shows the user's balance and a list of transactions

## Redeem Page

path: /redeem

- shows a list of rewards
- show disabled rewards if the user does not have enough balance

path: /redeem/{rewardId}

- shows the reward details
- allows the user to select a quantity and redeem the reward

## Dev — Webhook trigger

path: /dev/webhooks

- developer tool to POST Trip.com / Uber activity webhooks and credit users
- no auth required (matches partner webhook endpoints)
