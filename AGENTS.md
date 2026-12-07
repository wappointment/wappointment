# Wappointment plugin development instructions

## Architecture

Follow the existing layered architecture:

```text
React apiFetch
  -> REST route
  -> Controller
  -> Use Case
  -> small Action(s)
  -> Repository
  -> WpDbConnector
  -> JSON response
```

Keep responsibilities separated:

- `app/Routes/api.php`: central REST route configuration.
- `app/Controllers/`: WordPress REST and admin request handling.
- `app/Actions/`: small, readable classes that solve one focused task.
- `app/UseCases/`: the only orchestration layer that invokes actions; coordinate the workflow and combine small tasks.
- `app/Repositories/`: database access and queries.
- `app/Models/`: table schemas and searchable columns.
- `app/Http/Requests/`: request DTOs and WordPress request conversion.
- `app/System/Container.php`: dependency resolution.

## Backend pattern

1. Add REST endpoints to `app/Routes/api.php` with `name`, `method`, `path`, `controller`, and `cacheable`.
2. Implement the controller in `app/Controllers/Api/`. Give it a route-specific request DTO parameter in `__invoke()` and keep it thin.
3. Each controller is responsible for receiving its route-specific request object and passing it to exactly one use case; return a route-specific `DataObjectResponse` instead of constructing REST response objects.
4. Sanitize and validate REST input in the request DTO or in the use case boundary. Implement `fromWpRequest()` on endpoint-specific DTOs.
5. Put workflow orchestration in a use case. Use cases compose small actions and decide the order of operations.
5. Put database operations in repositories. Repositories should extend `app/Repositories/BaseRepository.php` and use `WpDbConnector`, not direct `$wpdb` access.
6. Models should extend `app/Models/BaseModel.php` and describe table/column/search metadata.
7. Use cases return immutable, route-specific classes extending `app/Http/DataObjectResponse.php`; their public readonly properties define the exact response payload.
8. Convert `DataObjectResponse` results and exceptions to `WP_REST_Response` only in `app/Actions/Routes/RegisterRestRoutesAction.php`; controllers must not call `wp_send_json*` or construct `WP_REST_Response`.

Example flow:

```text
ListClientsController
  -> ListClientsUseCase
  -> ListClientsAction
  -> ClientRepository
  -> Client model
  -> wappo_clients table
```

## Dependency injection

Use constructor injection. Let the `Container` resolve controller, action, repository, model, and database dependencies.

Register singleton services when their lifecycle must remain shared, such as `WpDbConnector` and `Settings`. Do not introduce a new service locator inside feature code.

## REST routes

Keep route names unique and stable because React may reference them by name.

- Use route paths and controller classes consistently.
- Route names use dotted namespaces, for example `clients.list` and `setup.service`.
- `PUT`, `PATCH`, and `DELETE` routes are normalized to POST endpoints by `RestApi`.
- After changing route definitions, ensure the JavaScript route file is regenerated when needed.
- Route configuration is the source for `resources/js-react/config/routes.js`.

## Request data

Prefer immutable request DTOs extending `Data` when an endpoint has structured input.

Each REST controller must declare the request DTO specific to its route as a parameter on `__invoke()`. The route registration boundary resolves that DTO from `WP_REST_Request` by calling `fromWpRequest()`.

Implement:

- One request DTO for each route when the endpoint has route-specific input.
- `fromWpRequest()` for REST request parsing and WordPress sanitization.
- Strong property types and readonly properties where appropriate.
- `toArray()`-compatible structures when nested data must be serialized.

The controller passes the route-specific DTO to one use case. A raw `WP_REST_Request` should not reach controllers other than through route injection, and must not reach actions or repositories.

## Actions and use cases

- An action solves one small, clearly named task and remains easy to read in isolation.
- Actions receive only task-specific values or DTOs, never raw `WP_REST_Request` objects.
- Prefer action names that state a single operation, such as `CreateClientAction`, `SearchClientsAction`, or `ValidateServiceInputAction`.
- Actions may use repositories to read or manipulate the database.
- Keep actions free of REST request and response formatting.
- A use case is the only place that invokes actions.
- Controllers must invoke use cases, not actions directly.
- Use cases coordinate multiple actions, state transitions, and fallback behavior for one application workflow.
- Actions should not invoke other actions or use cases.
- Throw `InvalidArgumentException` for invalid input and let the REST registration boundary convert validation failures into responses.

## Database migrations

- Place every `CREATE TABLE`, `ALTER TABLE`, index, or foreign-key schema change in `database/migrations/`.
- Use Laravel-style ordered filenames such as `2026_12_07_000001_create_clients_table.php`.
- Each migration file returns a `Migration` subclass and implements `up()` and, when supported, `down()`.
- `MigrationRunner` owns migration discovery, batching, applied-migration tracking, and rollback; feature actions must not contain table schemas or raw `CREATE TABLE`/`DROP TABLE` SQL.

## Repositories and models

- Each repository represents one domain data source and uses one matching model.
- Each model represents one specific database table and owns its table name and searchable column metadata.
- A repository should resolve table access through `WpDbConnector` and its model, not bind ad hoc SQL to an unrelated table.
- Extend `BaseRepository` for standard list, find, paginate, search, create, update, and delete operations.
- Add repository-specific methods only for behavior that belongs to that repository and model.
- Use model `searchableColumns` for generic search clauses.
- Prefix database table names through `WpDbConnector`; model table names omit the WordPress prefix.

## WordPress integration

Register plugin behavior in `app/System/Init.php` or the dedicated route/menu classes.

- Use WordPress actions and filters for hooks.
- Register admin pages through `app/Routes/AdminMenu.php`.
- Register REST routes during `rest_api_init`.
- Register shortcodes during `init`.
- Use WordPress APIs for capabilities, nonces, options, cron, scripts, styles, and REST responses.
- Keep plugin constants and bootstrap logic in the existing entry-point and system classes.

## Frontend pattern

The admin is a React application rendered inside a WordPress admin page.

- Keep the entry in `resources/js-react/index.js`.
- Keep screen-level components in `resources/js-react/components/`.
- Keep API calls and mutations in hooks or the existing utility layer.
- Centralize REST requests in `resources/js-react/utils/apiFetch.js`.
- Reference named PHP routes with `buildRoute()` instead of duplicating endpoint strings.
- Pass WordPress REST URL and nonce through `wappointmentData`.
- Keep React components focused on presentation and user interaction.

## File placement conventions

Place files according to responsibility:

```text
app/Controllers/Api/<Area>/<Operation>Controller.php
app/Actions/<Area>/<Operation>Action.php
app/UseCases/<Area>/<Operation>UseCase.php
app/Repositories/<Domain>Repository.php
app/Models/<Domain>.php
app/Http/Requests/<Operation>RequestData.php
resources/js-react/components/<Feature>.jsx
resources/js-react/hooks/use<Feature>.js
```

## Testing

Run the narrowest relevant test after a change.

PHP unit/integration tests:

```bash
vendor/bin/phpunit tests/Unit/<TestFile>.php
```

Browser tests:

```bash
npx playwright test
npx playwright test tests/e2e/<TestFile>.spec.js
```

- Add or update tests beside the behavior being changed.
- Test request validation and invalid-state cases for actions.
- Test route registration and controller parameter conversion for REST changes.
- Test repository behavior through the existing database/testing setup when data access changes.
- Keep test fixtures isolated and do not modify the disposable review database.

## Change scope

- Make the smallest change that follows the existing ownership boundaries.
- Do not bypass use cases, actions, or repositories by adding database or feature logic to controllers.
- Controllers inject their route-specific request DTO and call use cases only; use cases call actions; actions call repositories.
- Keep action classes small and single-purpose; move workflow coordination into use cases.
- Actions must not use global `$wpdb`, contain SQL, or manipulate domain tables directly; inject repositories instead.
- Do not use a repository without its matching model/table definition.
- Do not duplicate route definitions in React.
- Do not reimplement generic repository behavior in domain repositories.
- Preserve WordPress compatibility and existing naming conventions.
- Update generated JavaScript route configuration when route definitions change.
