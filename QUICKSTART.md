# Quick Start Guide

## 🐳 Docker Quick Start

### Build and Run
```bash
# Build the image
docker build -t ohcl-app:latest .

# Run the container
docker run -d -p 8080:8080 --name ohcl-app ohcl-app:latest

# Or use docker-compose
docker-compose up -d
```

Access: http://localhost:8080

## ☸️ Kubernetes Quick Start

### Prerequisites
- Kubernetes cluster running (Minikube, Kind, or cloud)
- kubectl configured

### Deploy

**Using scripts:**
```bash
# Linux/Mac
chmod +x deploy.sh
./deploy.sh build
./deploy.sh deploy
./deploy.sh port-forward

# Windows PowerShell
.\deploy.ps1 build
.\deploy.ps1 deploy
.\deploy.ps1 port-forward
```

**Manual deployment:**
```bash
# Build image
docker build -t ohcl-app:latest .

# Deploy to Kubernetes
kubectl apply -f k8s/

# Port forward to access
kubectl port-forward service/ohcl-service 8080:80 -n ohcl
```

### Check Status
```bash
# Using script
./deploy.sh status

# Or manually
kubectl get pods -n ohcl
kubectl get svc -n ohcl
```

### Cleanup
```bash
# Using script
./deploy.sh delete

# Or manually
kubectl delete -f k8s/
```

## 📋 Common Commands

### Docker
```bash
# Build
docker build -t ohcl-app:latest .

# Run
docker run -p 8080:8080 ohcl-app:latest

# View logs
docker logs -f ohcl-app

# Stop
docker stop ohcl-app
docker rm ohcl-app
```

### Kubernetes
```bash
# View pods
kubectl get pods -n ohcl

# View logs
kubectl logs -f deployment/ohcl-app -n ohcl

# Scale
kubectl scale deployment ohcl-app --replicas=3 -n ohcl

# Update image
kubectl set image deployment/ohcl-app ohcl-app=ohcl-app:v2 -n ohcl

# Delete
kubectl delete -f k8s/
```

## 🔧 Troubleshooting

### Docker Issues
- **Port already in use**: Change port mapping `-p 8081:8080`
- **Build fails**: Check Java version (requires 17+)
- **Container exits**: Check logs with `docker logs ohcl-app`

### Kubernetes Issues
- **Pods not starting**: Check with `kubectl describe pod <pod-name> -n ohcl`
- **Image pull errors**: Ensure image is built and available
- **Service not accessible**: Check service endpoints with `kubectl get endpoints -n ohcl`

## 📚 More Information

See [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment instructions.


