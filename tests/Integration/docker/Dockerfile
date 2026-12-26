FROM wordpress:7.2-php8.2-apache

RUN docker-php-ext-install pdo_mysql

COPY --from=composer:2 /usr/bin/composer /usr/local/bin/composer
COPY tests/Integration/docker/fake-sendmail /usr/local/bin/wappointment-test-sendmail
RUN chmod 755 /usr/local/bin/wappointment-test-sendmail \
    && printf '%s\n' 'sendmail_path = /usr/local/bin/wappointment-test-sendmail -t -i' > /usr/local/etc/php/conf.d/wappointment-mail.ini
WORKDIR /opt/wappointment
COPY composer.json composer.lock ./
COPY vendors/included/swiftmailer/swiftmailer/lib/swift_required.php vendors/included/swiftmailer/swiftmailer/lib/swift_required.php
RUN composer install --no-dev --no-interaction --prefer-dist --no-scripts

WORKDIR /var/www/html