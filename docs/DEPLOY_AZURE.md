# Deploy to Azure App Service (container)

These commands have not been run against a real subscription; review them before use. They create billable
resources. Reference: [Configure a custom container](https://learn.microsoft.com/azure/app-service/configure-custom-container).

```bash
RG=creatormind-rg; LOC=centralindia; ACR=<unique-acr-name>; APP=<unique-app-name>; PG=<unique-db-name>
az group create -n $RG -l $LOC

# 1. Build the image in Azure (no local Docker needed)
az acr create -g $RG -n $ACR --sku Basic
az acr build -r $ACR -t creatormind:v1 .

# 2. PostgreSQL (recommended: SQLite on App Service shared storage locks badly)
az postgres flexible-server create -g $RG -n $PG --admin-user cmadmin --admin-password '<strong-password>' \
  --tier Burstable --sku-name Standard_B1ms --public-access 0.0.0.0
az postgres flexible-server db create -g $RG -s $PG -d creatormind

# 3. Web app, pulling the image with its managed identity
az appservice plan create -g $RG -n cm-plan --is-linux --sku B1
az webapp create -g $RG -p cm-plan -n $APP --container-image-name $ACR.azurecr.io/creatormind:v1
PID=$(az webapp identity assign -g $RG -n $APP --query principalId -o tsv)
az role assignment create --assignee $PID --role AcrPull --scope $(az acr show -g $RG -n $ACR --query id -o tsv)
az webapp config set -g $RG -n $APP --generic-configurations '{"acrUseManagedIdentityCreds": true}'
az webapp update -g $RG -n $APP --https-only true

# 4. Settings (keep real secrets in Key Vault and reference them for production)
az webapp config appsettings set -g $RG -n $APP --settings WEBSITES_PORT=8000 APP_ENV=production \
  FORWARDED_ALLOW_IPS='*' SECRET_KEY="$(python -c 'import secrets;print(secrets.token_urlsafe(48))')" \
  DATABASE_URL="postgresql://cmadmin:<url-encoded-password>@$PG.postgres.database.azure.com:5432/creatormind?sslmode=require" \
  CORS_ORIGINS="https://$APP.azurewebsites.net" \
  AZURE_AI_ENDPOINT="<endpoint>" AZURE_AI_KEY="<key>" AZURE_AI_MODEL="<deployment>"
az webapp restart -g $RG -n $APP
```

Then check `https://<app>.azurewebsites.net/api/health`, and set it as the Health check path.

Notes
- Migrations run at container start. Keep one instance.
- App Service ends HTTP requests after about 230 seconds. If agent runs time out, lower
  `AZURE_AI_TIMEOUT_SECONDS` / `AZURE_AI_MAX_RETRIES` or use a faster deployment.
- If the app's address differs from the one above, use the real address in `CORS_ORIGINS`.
