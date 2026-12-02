/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const users = new Collection({
    "type": "auth",
    "name": "users",
    "listRule": "@request.auth.id != '' && (@request.auth.role = 'admin' || id = @request.auth.id)",
    "viewRule": "@request.auth.id != '' && (@request.auth.role = 'admin' || id = @request.auth.id)",
    "createRule": null,
    "updateRule": "@request.auth.id != '' && (@request.auth.role = 'admin' || id = @request.auth.id)",
    "deleteRule": "@request.auth.role = 'admin'",
    "manageRule": null,
    "authRule": "",
    "fields": [
      {"autogeneratePattern": "[a-z0-9]{15}", "hidden": false, "id": "text3208210256", "max": 15, "min": 15, "name": "id", "pattern": "^[a-z0-9]+$", "presentable": false, "primaryKey": true, "required": true, "system": true, "type": "text"},
      {"cost": 0, "hidden": true, "id": "password901924565", "max": 0, "min": 8, "name": "password", "pattern": "", "presentable": false, "required": true, "system": true, "type": "password"},
      {"autogeneratePattern": "[a-zA-Z0-9]{50}", "hidden": true, "id": "text2504183744", "max": 60, "min": 30, "name": "tokenKey", "pattern": "", "presentable": false, "primaryKey": false, "required": true, "system": true, "type": "text"},
      {"exceptDomains": null, "hidden": false, "id": "email3885137012", "name": "email", "onlyDomains": null, "presentable": false, "required": false, "system": true, "type": "email"},
      {"hidden": false, "id": "bool1547992806", "name": "emailVisibility", "presentable": false, "required": false, "system": true, "type": "bool"},
      {"hidden": false, "id": "bool256245529", "name": "verified", "presentable": false, "required": false, "system": true, "type": "bool"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_username01", "max": 30, "min": 3, "name": "username", "pattern": "^[0-9]+$", "presentable": false, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_name00001", "max": 120, "min": 1, "name": "name", "pattern": "", "presentable": true, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_sap000001", "max": 30, "min": 1, "name": "sap", "pattern": "", "presentable": false, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"hidden": false, "id": "sel_role00001", "maxSelect": 1, "name": "role", "presentable": false, "required": true, "system": false, "type": "select", "values": ["admin", "viewer"]},
      {"hidden": false, "id": "bool_mustchg1", "name": "must_change_password", "presentable": false, "required": false, "system": false, "type": "bool"},
      {"hidden": false, "id": "autodate_c001", "name": "created", "onCreate": true, "onUpdate": false, "presentable": false, "system": false, "type": "autodate"},
      {"hidden": false, "id": "autodate_u001", "name": "updated", "onCreate": true, "onUpdate": true, "presentable": false, "system": false, "type": "autodate"}
    ],
    "indexes": [
      "CREATE UNIQUE INDEX idx_users_username ON users (username)",
      "CREATE UNIQUE INDEX idx_users_sap ON users (sap)",
      "CREATE UNIQUE INDEX idx_users_tokenKey ON users (tokenKey)",
      "CREATE UNIQUE INDEX idx_users_email ON users (email) WHERE email != ''"
    ],
    "passwordAuth": {"enabled": true, "identityFields": ["username", "email"]},
    "oauth2": {"enabled": false, "mappedFields": {"id": "", "name": "name", "username": "username", "avatarURL": ""}, "providers": []},
    "mfa": {"enabled": false, "duration": 1800, "rule": ""},
    "otp": {"enabled": false, "duration": 180, "length": 8, "emailTemplate": {"subject": "OTP for {APP_NAME}", "body": "<p>Your one-time password is: <strong>{OTP}</strong></p>"}},
    "authToken": {"duration": 1209600},
    "passwordResetToken": {"duration": 1800},
    "emailChangeToken": {"duration": 1800},
    "verificationToken": {"duration": 604800},
    "fileToken": {"duration": 180},
    "verificationTemplate": {"subject": "Verify your {APP_NAME} email", "body": "<p>Verify: <a href='{APP_URL}/_/#/auth/confirm-verification/{TOKEN}'>link</a></p>"},
    "resetPasswordTemplate": {"subject": "Reset your {APP_NAME} password", "body": "<p>Reset: <a href='{APP_URL}/_/#/auth/confirm-password-reset/{TOKEN}'>link</a></p>"},
    "confirmEmailChangeTemplate": {"subject": "Confirm your {APP_NAME} new email address", "body": "<p>Confirm: <a href='{APP_URL}/_/#/auth/confirm-email-change/{TOKEN}'>link</a></p>"}
  });
  app.save(users);

  const circulars = new Collection({
    "type": "base",
    "name": "circulars",
    "listRule": "@request.auth.id != ''",
    "viewRule": "@request.auth.id != ''",
    "createRule": "@request.auth.role = 'admin'",
    "updateRule": "@request.auth.role = 'admin'",
    "deleteRule": "@request.auth.role = 'admin'",
    "fields": [
      {"autogeneratePattern": "[a-z0-9]{15}", "hidden": false, "id": "text3208210256", "max": 15, "min": 15, "name": "id", "pattern": "^[a-z0-9]+$", "presentable": false, "primaryKey": true, "required": true, "system": true, "type": "text"},
      {"hidden": false, "id": "num_sl0000001", "max": null, "min": null, "name": "sl", "onlyInt": true, "presentable": false, "required": true, "system": false, "type": "number"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_subj0001", "max": 500, "min": 1, "name": "subject", "pattern": "", "presentable": true, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_date0001", "max": 50, "min": 0, "name": "date", "pattern": "", "presentable": false, "primaryKey": false, "required": false, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_app00001", "max": 200, "min": 0, "name": "applicability", "pattern": "", "presentable": false, "primaryKey": false, "required": false, "system": false, "type": "text"},
      {"hidden": false, "id": "file_pdf00001", "maxSelect": 1, "maxSize": 20971520, "mimeTypes": ["application/pdf"], "name": "pdf", "presentable": false, "protected": false, "required": false, "system": false, "thumbs": [], "type": "file"},
      {"hidden": false, "id": "autodate_c002", "name": "created", "onCreate": true, "onUpdate": false, "presentable": false, "system": false, "type": "autodate"},
      {"hidden": false, "id": "autodate_u002", "name": "updated", "onCreate": true, "onUpdate": true, "presentable": false, "system": false, "type": "autodate"}
    ],
    "indexes": []
  });
  app.save(circulars);

  const documents = new Collection({
    "type": "base",
    "name": "documents",
    "listRule": "@request.auth.id != ''",
    "viewRule": "@request.auth.id != ''",
    "createRule": "@request.auth.role = 'admin'",
    "updateRule": "@request.auth.role = 'admin'",
    "deleteRule": "@request.auth.role = 'admin'",
    "fields": [
      {"autogeneratePattern": "[a-z0-9]{15}", "hidden": false, "id": "text3208210256", "max": 15, "min": 15, "name": "id", "pattern": "^[a-z0-9]+$", "presentable": false, "primaryKey": true, "required": true, "system": true, "type": "text"},
      {"hidden": false, "id": "file_doc00001", "maxSelect": 1, "maxSize": 52428800, "mimeTypes": [], "name": "file", "presentable": false, "protected": false, "required": true, "system": false, "thumbs": [], "type": "file"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_upby0001", "max": 120, "min": 0, "name": "uploaded_by", "pattern": "", "presentable": false, "primaryKey": false, "required": false, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_upsap001", "max": 30, "min": 0, "name": "uploaded_by_sap", "pattern": "", "presentable": false, "primaryKey": false, "required": false, "system": false, "type": "text"},
      {"hidden": false, "id": "autodate_c003", "name": "created", "onCreate": true, "onUpdate": false, "presentable": false, "system": false, "type": "autodate"},
      {"hidden": false, "id": "autodate_u003", "name": "updated", "onCreate": true, "onUpdate": true, "presentable": false, "system": false, "type": "autodate"}
    ],
    "indexes": []
  });
  app.save(documents);
  const usersCol = app.findCollectionByNameOrId("users");
  const circCol = app.findCollectionByNameOrId("circulars");

  const readSigns = new Collection({
    "type": "base",
    "name": "read_signs",
    "listRule": "@request.auth.id != '' && (@request.auth.role = 'admin' || user = @request.auth.id)",
    "viewRule": "@request.auth.id != '' && (@request.auth.role = 'admin' || user = @request.auth.id)",
    "createRule": "@request.auth.id != '' && @request.auth.role = 'viewer' && user = @request.auth.id",
    "updateRule": "@request.auth.id != '' && @request.auth.role = 'viewer' && user = @request.auth.id",
    "deleteRule": "@request.auth.role = 'admin'",
    "fields": [
      {"autogeneratePattern": "[a-z0-9]{15}", "hidden": false, "id": "text3208210256", "max": 15, "min": 15, "name": "id", "pattern": "^[a-z0-9]+$", "presentable": false, "primaryKey": true, "required": true, "system": true, "type": "text"},
      {"cascadeDelete": true, "collectionId": circCol.id, "hidden": false, "id": "rel_circ00001", "maxSelect": 1, "minSelect": 0, "name": "circular", "presentable": false, "required": true, "system": false, "type": "relation"},
      {"cascadeDelete": true, "collectionId": usersCol.id, "hidden": false, "id": "rel_user00001", "maxSelect": 1, "minSelect": 0, "name": "user", "presentable": false, "required": true, "system": false, "type": "relation"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_rssap001", "max": 30, "min": 1, "name": "sap", "pattern": "", "presentable": false, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_rsname01", "max": 120, "min": 1, "name": "name", "pattern": "", "presentable": false, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_rsemail1", "max": 200, "min": 0, "name": "email", "pattern": "", "presentable": false, "primaryKey": false, "required": false, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_rsat0001", "max": 50, "min": 0, "name": "viewed_at", "pattern": "", "presentable": false, "primaryKey": false, "required": false, "system": false, "type": "text"},
      {"hidden": false, "id": "autodate_c004", "name": "created", "onCreate": true, "onUpdate": false, "presentable": false, "system": false, "type": "autodate"},
      {"hidden": false, "id": "autodate_u004", "name": "updated", "onCreate": true, "onUpdate": true, "presentable": false, "system": false, "type": "autodate"}
    ],
    "indexes": [
      "CREATE INDEX idx_rs_circular ON read_signs (circular)",
      "CREATE INDEX idx_rs_sap ON read_signs (sap)"
    ]
  });
  app.save(readSigns);

  const queries = new Collection({
    "type": "base",
    "name": "queries",
    "listRule": "@request.auth.id != '' && (@request.auth.role = 'admin' || user = @request.auth.id)",
    "viewRule": "@request.auth.id != '' && (@request.auth.role = 'admin' || user = @request.auth.id)",
    "createRule": "@request.auth.id != '' && @request.auth.role = 'viewer' && user = @request.auth.id",
    "updateRule": null,
    "deleteRule": "@request.auth.role = 'admin'",
    "fields": [
      {"autogeneratePattern": "[a-z0-9]{15}", "hidden": false, "id": "text3208210256", "max": 15, "min": 15, "name": "id", "pattern": "^[a-z0-9]+$", "presentable": false, "primaryKey": true, "required": true, "system": true, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_qsubj001", "max": 300, "min": 1, "name": "subject", "pattern": "", "presentable": true, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_qmsg0001", "max": 5000, "min": 1, "name": "message", "pattern": "", "presentable": false, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"cascadeDelete": false, "collectionId": usersCol.id, "hidden": false, "id": "rel_quser001", "maxSelect": 1, "minSelect": 0, "name": "user", "presentable": false, "required": true, "system": false, "type": "relation"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_qsap0001", "max": 30, "min": 1, "name": "sap", "pattern": "", "presentable": false, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_qname001", "max": 120, "min": 1, "name": "name", "pattern": "", "presentable": false, "primaryKey": false, "required": true, "system": false, "type": "text"},
      {"autogeneratePattern": "", "hidden": false, "id": "text_qemail01", "max": 200, "min": 0, "name": "email", "pattern": "", "presentable": false, "primaryKey": false, "required": false, "system": false, "type": "text"},
      {"hidden": false, "id": "autodate_c005", "name": "created", "onCreate": true, "onUpdate": false, "presentable": false, "system": false, "type": "autodate"},
      {"hidden": false, "id": "autodate_u005", "name": "updated", "onCreate": true, "onUpdate": true, "presentable": false, "system": false, "type": "autodate"}
    ],
    "indexes": []
  });
  app.save(queries);
}, (app) => {
  const queries = app.findCollectionByNameOrId("queries");
  app.delete(queries);
  const readSigns = app.findCollectionByNameOrId("read_signs");
  app.delete(readSigns);
  const documents = app.findCollectionByNameOrId("documents");
  app.delete(documents);
  const circulars = app.findCollectionByNameOrId("circulars");
  app.delete(circulars);
  const users = app.findCollectionByNameOrId("users");
  app.delete(users);
});
