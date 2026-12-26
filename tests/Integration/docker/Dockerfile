FROM wordpress:6.4.3-php8.2-apache

RUN docker-php-ext-install pdo_mysql

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
WORKDIR /opt/wappointment
COPY composer.json composer.lock ./
COPY vendors/included/swiftmailer/swiftmailer/lib/swift_required.php vendors/included/swiftmailer/swiftmailer/lib/swift_required.php
RUN composer install --no-dev --no-interaction --prefer-dist --no-scripts

WORKDIR /var/www/html