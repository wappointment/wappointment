# Local v3 development

When asked to work on v3, keep these WordPress sites separate:

- The v3 checkout runs at http://127.0.0.1:18089/ in the `wappointment-local`
  Docker project. The checkout is mounted into WordPress; the database uses the
  persistent `wappointment-local_database` volume.
- https://wpgit.lndo.site/ is the reference site, managed by Lando in
  `/home/ben/Server/docker/wpgit-lando`. It should run the latest published
  WordPress.org `wappointment` plugin, not a symlink to the v3 checkout.

## Start the v3 site

If the existing containers are stopped, start them without deleting their data:

```sh
docker start wappointment-local-db-1
docker start wappointment-local-wordpress-1
```

Verify the site responds and the following command reports v3 active:

```sh
docker exec wappointment-local-wordpress-1 wp plugin status wappointment --allow-root
```

If the containers need to be recreated, use
[the booking Compose file](tests/docker/booking.compose.yml) with a persistent
override like the following, rather than its disposable tmpfs database:

```yaml
services:
  db:
    tmpfs: !reset []
    volumes:
      - database:/var/lib/mysql
  wordpress:
    volumes:
      - wordpress:/var/www/html
volumes:
  database:
  wordpress:
```

Save the override outside the repository, then use its path in:

```sh
docker compose -p wappointment-local -f tests/docker/booking.compose.yml \
  -f /path/to/local-override.yml up -d --wait
```

The project name `wappointment-local` reuses its existing volumes. Do not run
`down -v` or the destructive booking integration tests against this development
database. If creating a new site, install WordPress and activate the plugin; do
not overwrite an existing installation.

## Prepare the Lando reference site

From `/home/ben/Server/docker/wpgit-lando`, use `lando ssh` to inspect
`/app/wordpress/wp-content/plugins/wappointment`. If it is a symlink to
`/user/Code/wappointment/addons/wappointment-plugin`, unlink the symlink only,
then install the latest release:

```sh
lando ssh -c 'unlink /app/wordpress/wp-content/plugins/wappointment'
lando ssh -c 'wp --path=/app/wordpress plugin install wappointment --skip-plugins --skip-themes'
```

If it is already a regular plugin directory, check its version and update the
WordPress.org release if needed. Never delete or overwrite an unexpected directory
or symlink. Preserve the existing site database and other plugins.

After replacing the symlink or updating the plugin, recycle Apache workers:

```sh
docker exec wpgit_appserver_1 apachectl -k graceful
```

Verify that the plugin is active, that
https://wpgit.lndo.site/booking-page-2/ serves the release's asset URLs and that
those assets load successfully. CLI plugin status alone is insufficient: Apache
workers previously kept serving v3 from the old symlink target.

The Lando project's `.lando.base.yml` contains a command that recreates the v3
symlink if that configuration is used. Check the effective configuration before
restarting or rebuilding Lando.


to connect ot the backend of boths site use the following username password pairs:

http://127.0.0.1:18089/wp-admin/
local-admin
Local-Wappointment-2026!

https://wpgit.lndo.site/wp-admin/
admin
u(g0Y*Tnyw9hxGLhLo