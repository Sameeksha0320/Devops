# Expense Tracker POC (React + Express)

A lightweight, headless expense tracker with a Vite React frontend and a Node/Express backend. No database—data is stored in-memory on the backend process. Ready for Docker and Kubernetes, with health/readiness endpoints and minimal footprint.

## Features

- **Backend (Express)**: In-memory store, `GET/POST /api/expenses`, `GET /healthz`, `GET /readyz`, CORS, logging.
- **Frontend (Vite React + Nginx)**: Add/Filter expenses, table view, health indicator.
- **Docker**: Separate images for backend and frontend.
- **Kubernetes**: Deployments, Services, Nginx config via ConfigMap, probes, NodePort exposure. Same-origin `/api` via Nginx proxy.

## Architecture

```mermaid
flowchart TB
  %% Browser
  subgraph Browser
    BR[User Browser]
  end

  %% Optional local access method
  subgraph Local Access
    PF[Port-forward\nlocalhost:3000 -> svc/expense-frontend:80]
  end

  %% Cluster resources
  subgraph Minikube / K8s Cluster
    direction LR
    subgraph Frontend
      FE_POD[Nginx container\nfrontend pod :80]
      SVC_FE[(Service expense-frontend\nClusterIP :80)]
      NP_FE((NodePort :30080))
    end

    subgraph Backend
      BE_POD[Express container\nbackend pod :8080]
      SVC_BE[(Service expense-backend\nClusterIP :8080)]
      NP_BE((NodePort :30081))
    end
  end

  %% User paths
  BR -->|HTTP GET/POST| PF
  BR -->|HTTP http://<minikube-ip>:30080| NP_FE
  NP_FE --> SVC_FE --> FE_POD

  %% Proxying API from frontend to backend
  FE_POD -- proxy /api --> SVC_BE --> BE_POD

  %% Optional direct backend NodePort (health/debug)
  BR -. HTTP http://<minikube-ip>:30081/healthz .-> NP_BE
```

- Frontend serves static files and proxies `GET/POST /api/*` to backend service.
- Health endpoints:
  - Frontend: `GET /healthz` (Nginx responds OK)
  - Backend: `GET /healthz` liveness, `GET /readyz` readiness

## Repository Structure

- `backend/`
  - `src/server.js` — Express server and routes
  - `src/store.js` — In-memory store
  - `Dockerfile`
  - `.dockerignore`
  - `package.json`
- `frontend/`
  - `src/App.jsx`, `src/main.jsx`
  - `index.html`
  - `vite.config.js`
  - `Dockerfile` — Build with Node, serve via Nginx
  - `nginx.conf` — SPA + `/healthz`
  - `.dockerignore`
- `docker-compose.yml` — Local docker compose stack
- `k8s/`
  - `namespace.yaml`
  - `backend-deployment.yaml` (Deployment + ClusterIP Service)
  - `frontend-configmap.yaml` (Nginx config with `/api` proxy)
  - `frontend-deployment.yaml` (Deployment + ClusterIP Service)
  - `frontend-service-nodeport.yaml` (NodePort 30080)
  - `backend-service-nodeport.yaml` (NodePort 30081)

## Backend API

- `GET /healthz` → `{ status: "ok", uptime }`
- `GET /readyz` → `{ ready: true|false }`
- `GET /api/expenses?category=&from=&to=` → `{ items: [...] }`
- `POST /api/expenses` → Creates an expense
  - Body: `{ "title": string, "amount": number, "category": string, "date": "YYYY-MM-DD" }`

## Local Development (Docker Compose)

Prereqs: Docker Desktop installed.

- Build and run:

```bash
docker compose up -d --build
```

- Open:
  - Frontend: http://localhost:3001
  - Backend health: http://localhost:8080/healthz

- Stop:

```bash
docker compose down
```

## Kubernetes (Minikube example)

Images used in manifests: `expense-tracker-frontend:local`, `expense-tracker-backend:local`.

1) Build images locally (already done if you used compose):

```bash
docker build -t expense-tracker-backend:local backend
docker build -t expense-tracker-frontend:local frontend
```

2) Switch to minikube context and make images available:

```bash
kubectl config use-context minikube
minikube image load expense-tracker-backend:local
minikube image load expense-tracker-frontend:local
```

3) Apply manifests:

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/backend-deployment.yaml
kubectl apply -f k8s/frontend-configmap.yaml
kubectl apply -f k8s/frontend-deployment.yaml
kubectl apply -f k8s/frontend-service-nodeport.yaml
kubectl apply -f k8s/backend-service-nodeport.yaml
```

4) Wait for pods:

```bash
kubectl -n expensetracker get pods -w
```

5) Access (choose one):

- NodePort (may be blocked on some macOS setups):

```bash
echo "http://$(minikube ip):30080"   # frontend
echo "http://$(minikube ip):30081/healthz"   # backend
```

- Port-forward (reliable):

```bash
kubectl -n expensetracker port-forward svc/expense-frontend 3000:80
# Open http://localhost:3000
```

- `minikube service` helper (reliable):

```bash
minikube service expense-frontend -n expensetracker --url
# Use the printed http://127.0.0.1:xxxxx URL
```

- LoadBalancer + tunnel (reliable):

```bash
kubectl -n expensetracker patch svc expense-frontend -p '{"spec":{"type":"LoadBalancer"}}'
minikube tunnel
# Then check external IP:
kubectl -n expensetracker get svc expense-frontend -o wide
```

## Environment Variables

- Backend:
  - `PORT` (default: 8080)
  - `ALLOW_ORIGIN` (default: `*`)
- Frontend:
  - `VITE_API_BASE` — If not set, frontend uses relative `/api` (for K8s via Nginx proxy).

## Health/Readiness

- Backend:
  - Liveness: `GET /healthz`
  - Readiness: `GET /readyz`
- Frontend:
  - Liveness: `GET /healthz` (Nginx static 200)

## Troubleshooting

- **Pods Pending / ImagePullBackOff**:
  - Ensure kubectl context is `minikube`: `kubectl config current-context`
  - Load local images into minikube: `minikube image load expense-tracker-frontend:local && minikube image load expense-tracker-backend:local`
  - Restart deployments: `kubectl -n expensetracker rollout restart deploy/expense-frontend deploy/expense-backend`

- **NodePort timeouts on macOS**:
  - This can happen with the Docker driver. Alternatives:
    - `kubectl port-forward svc/expense-frontend 3000:80` → http://localhost:3000
    - `minikube service expense-frontend -n expensetracker --url`
    - Switch to LoadBalancer + `minikube tunnel`

- **Verify services/endpoints**:

```bash
kubectl -n expensetracker get svc -o wide
kubectl -n expensetracker get endpoints
kubectl -n expensetracker describe svc expense-frontend-nodeport
kubectl -n expensetracker describe svc expense-backend-nodeport
```

## Clean Up

```bash
kubectl delete ns expensetracker || true
docker compose down || true
```

## Roadmap

- Optional persistence layer (e.g., SQLite or Postgres)
- Ingress with TLS
- CI build and push to container registry
- Horizontal Pod Autoscaler, resource tuning
