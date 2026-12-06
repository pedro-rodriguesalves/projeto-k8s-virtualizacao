# Deploy de Aplicação em Kubernetes - Autoridade



Projeto de deploy de uma aplicação fullstack em cluster Kubernetes local (**kind**), aplicando isolamento por namespaces, alta disponibilidade com múltiplas réplicas, configuração externa via ConfigMap/Secrets, persistência com StatefulSet + PVC e roteamento via NGINX Ingress Controller.



---



## Arquitetura e Namespaces



- **Namespace `app`:**

  - **Frontend (React + Vite + Nginx):** `Deployment` (2 réplicas) + `Service` (`ClusterIP`).

  - **Backend (Python + Flask):** `Deployment` (2 réplicas) + `Service` (`ClusterIP`), configurado via `ConfigMap` e `Secret`.

  - **Ingress (`nginx`):** Roteia `/` para o Frontend e `/api` para o Backend.

- **Namespace `database`:**

  - **PostgreSQL:** `StatefulSet` (1 réplica) + `Service` (`ClusterIP`), com armazenamento persistente via `PersistentVolumeClaim` (`postgres-pvc`) e credenciais em `Secret`.



---



## Estrutura do Repositório



```text

projeto-k8s-deploy/

├── README.md

├── namespace.yaml

├── frontend/

│   └── deployment.yaml

├── backend/

│   ├── configmap.yaml

│   ├── secret.yaml

│   └── deployment.yaml

├── database/

│   ├── secret.yaml

│   ├── pvc.yaml

│   └── statefulset.yaml

└── ingress/

    └── ingress.yaml

```



---



## Pré-requisitos



- Docker

- `kind`

- `kubectl`



---



## Passo a Passo para Subir o Ambiente



### 1. Preparar o Ambiente e Liberar a Porta 80 (Linux)



Certifique-se de que nenhum servidor web local (como Apache ou Nginx) esteja ocupando a porta `80`:



```bash

sudo systemctl stop apache2

sudo systemctl disable apache2

```

Suba o cluster e garanta que os nós estejam habilitados para agendamento de Pods:



```bash

kind create cluster --name autoridade --config kind-config.yaml

kubectl get nodes

```



### 2. Instalar e Fixar o NGINX Ingress Controller



Instale o controlador adaptado para `kind`:



```bash
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml

```



### 3. Aplicar os Manifestos da Aplicação



Na raiz do repositório `projeto-k8s-deploy/`, execute os manifestos na ordem:



```bash

# 3.1 Namespaces (app e database)

kubectl apply -f namespace.yaml



# 3.2 Banco de Dados PostgreSQL (namespace: database)

kubectl apply -f database/


# 3.3 Backend Flask (namespace: app)

kubectl apply -f backend/


# 3.4 Frontend React e Ingress (namespace: app)

kubectl apply -f frontend/

kubectl apply -f ingress/

```



---



## Verificação e Testes



### Conferir status dos recursos



```bash

kubectl get pvc,pod,svc -n database

kubectl get pod,svc,ingress -n app

```



### Testar Endpoints e Interface



- **Frontend (Browser):** `http://localhost/`

- **API Healthcheck:** `http://localhost/api/health`

- **API Mensagens (GET/POST):** `http://localhost/api/mensagens`



Testes via linha de comando (`curl`):



```bash

# Verificar saúde da API

curl -i http://localhost/api/health



# Listar mensagens

curl -i http://localhost/api/mensagens



# Criar nova mensagem

curl -i -X POST http://localhost/api/mensagens \
-H "Content-Type: application/json" \
-d '{"autor": "Pedro", "texto": "Deploy completo no Kubernetes!"}'



# Verificar resposta do Frontend

curl -I http://localhost

```



### Validar Persistência e Alta Disponibilidade



```bash

# Testar persistência deletando o pod do PostgreSQL

kubectl delete pod postgres-0 -n database

curl -s http://localhost/api/mensagens



# Testar alta disponibilidade deletando uma réplica do backend e do frontend

kubectl delete pod $(kubectl get pods -n app -l app=backend -o jsonpath='{.items[0].metadata.name}') -n app

kubectl delete pod $(kubectl get pods -n app -l app=frontend -o jsonpath='{.items[0].metadata.name}') -n app

kubectl get pods -n app

```



---



## Limpeza do Ambiente

Para remover completamente o cluster `kind`:



```bash

kind delete cluster --name autoridade 

```

## Bônus TLS


Baixar o `cert-manager`:

```bash
kubectl apply -f https://github.com/cert-manager/cert-manager/releases/latest/download/cert-manager.yaml

```

Subir o `cert-manager`:

```bash
kubectl apply -f ingress/bonus/issuer.yaml
kubectl apply -f ingress/bonus/ingress.yaml

```

Testar o Acesso:

```bash
curl -k -i https://localhost/api/mensagens

https://localhost/
```

## Bônus Helm Chart:

Baixar o Helm e Remover o PostgreSQL Antigo:

```bash

helm version || (curl -fsSL https://raw.githubusercontent.com/helm/helm/main/scripts/get-helm-3 | bash)

kubectl delete -f database/statefulset.yaml -f database/pvc.yaml -f database/secret.yaml --ignore-not-found

helm repo add bitnami https://charts.bitnami.com/bitnami && helm repo update

helm install postgres-helm bitnami/postgresql \
  --namespace database \
  --set fullnameOverride=postgres-service \
  --set auth.username=app_user \
  --set auth.password=app_password_123 \
  --set auth.database=mensagens_db \
  --set primary.persistence.enabled=true \
  --set primary.persistence.size=1Gi
```

Reiniciar o Deployment:

```bash

kubectl rollout restart deployment/backend -n app && \
kubectl rollout status deployment/backend -n app --timeout=90s

```

Testar o Helm + TLS:

```bash
curl -k -i -X POST https://localhost/api/mensagens \
  -H "Content-Type: application/json" \
  -d '{"autor": "Pedro", "texto": "Helm + Cert-Manager funcionando!"}' && \
curl -k -s https://localhost/api/mensagens
```

