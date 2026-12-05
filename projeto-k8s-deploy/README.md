# Deploy Fullstack em Kubernetes (Kind) — React + Flask + PostgreSQL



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



### 2. Criar o Cluster Kind (1 Control-Plane + 2 Workers)



Crie o arquivo de configuração `kind-config.yaml`:



```yaml

kind: Cluster

apiVersion: kind.x-k8s.io/v1alpha4

nodes:

  - role: control-plane

    extraPortMappings:

      - containerPort: 80

        hostPort: 80

        protocol: TCP

      - containerPort: 443

        hostPort: 443

        protocol: TCP

  - role: worker

  - role: worker

```



Suba o cluster e garanta que os nós estejam habilitados para agendamento de Pods:



```bash

kind create cluster --name meu-projeto --config kind-config.yaml

kubectl uncordon meu-projeto-control-plane meu-projeto-worker meu-projeto-worker2

kubectl get nodes

```



### 3. Instalar e Fixar o NGINX Ingress Controller no Control-Plane



Instale o controlador adaptado para `kind` e fixe-o no nó `control-plane` (único nó com a porta `80` mapeada no Docker):



```bash

kubectl label node meu-projeto-control-plane ingress-ready=true --overwrite



kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml



kubectl wait --namespace ingress-nginx \

  --for=condition=ready pod \

  --selector=app.kubernetes.io/component=controller \

  --timeout=90s



kubectl patch deployment ingress-nginx-controller -n ingress-nginx \

  -p '{"spec":{"template":{"spec":{"nodeSelector":{"kubernetes.io/hostname":"meu-projeto-control-plane"}}}}}'



kubectl rollout status deployment/ingress-nginx-controller -n ingress-nginx --timeout=90s

```



### 4. Aplicar os Manifestos da Aplicação



Na raiz do repositório `projeto-k8s-deploy/`, execute os manifestos na ordem:



```bash

# 4.1 Namespaces (app e database)

kubectl apply -f namespace.yaml



# 4.2 Banco de Dados PostgreSQL (namespace: database)

kubectl apply -f database/secret.yaml

kubectl apply -f database/pvc.yaml

kubectl apply -f database/statefulset.yaml



# Aguardar o PostgreSQL ficar pronto

kubectl wait --for=condition=ready pod/postgres-0 -n database --timeout=90s



# 4.3 Backend Flask (namespace: app)

kubectl apply -f backend/secret.yaml

kubectl apply -f backend/configmap.yaml

kubectl apply -f backend/deployment.yaml



# 4.4 Frontend React e Ingress (namespace: app)

kubectl apply -f frontend/deployment.yaml

kubectl apply -f ingress/ingress.yaml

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

kubectl wait --for=condition=ready pod/postgres-0 -n database --timeout=60s

curl -s http://localhost/api/mensagens



# Testar alta disponibilidade deletando uma réplica do backend e do frontend

kubectl delete pod $(kubectl get pods -n app -l app=backend -o jsonpath='{.items[0].metadata.name}') -n app

kubectl delete pod $(kubectl get pods -n app -l app=frontend -o jsonpath='{.items[0].metadata.name}') -n app

kubectl get pods -n app

```



---



## Limpeza do Ambiente



Para remover os recursos da aplicação mantendo o cluster:



```bash

kubectl delete -f ingress/ingress.yaml

kubectl delete -f frontend/deployment.yaml

kubectl delete -f backend/deployment.yaml

kubectl delete -f backend/configmap.yaml

kubectl delete -f backend/secret.yaml

kubectl delete -f database/statefulset.yaml

kubectl delete -f database/pvc.yaml

kubectl delete -f database/secret.yaml

kubectl delete -f namespace.yaml

```



Para remover completamente o cluster `kind`:



```bash

kind delete cluster --name meu-projeto

```
