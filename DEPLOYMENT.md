# Deployment Guide - OHCL Stock Market Charts

This guide explains how to deploy the OHCL application using Docker and Kubernetes.

## Prerequisites

- Docker installed and running
- Kubernetes cluster (Minikube, Kind, or cloud provider)
- kubectl configured
- Maven (for local builds)

## Quick Start with Docker

### Build the Docker Image

```bash
cd OHCL
docker build -t ohcl-app:latest .
```

### Run with Docker

```bash
docker run -d -p 8080:8080 --name ohcl-app ohcl-app:latest
```

### Run with Docker Compose

```bash
docker-compose up -d
```

Access the application at: http://localhost:8080

## Kubernetes Deployment

### 1. Build and Push Docker Image

First, build the image:

```bash
docker build -t ohcl-app:latest .
```

If using a container registry (Docker Hub, GCR, ECR, etc.):

```bash
# Tag for your registry
docker tag ohcl-app:latest your-registry/ohcl-app:latest

# Push to registry
docker push your-registry/ohcl-app:latest
```

**Note:** Update the image name in `k8s/deployment.yaml` if using a registry.

### 2. Create Namespace (Optional)

```bash
kubectl apply -f k8s/namespace.yaml
kubectl config set-context --current --namespace=ohcl
```

### 3. Deploy Application

```bash
# Deploy all resources
kubectl apply -f k8s/

# Or deploy individually
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/deployment.yaml
kubectl apply -f k8s/service.yaml
kubectl apply -f k8s/ingress.yaml  # Optional, if you have ingress controller
```

### 4. Check Deployment Status

```bash
# Check pods
kubectl get pods -l app=ohcl-app

# Check services
kubectl get svc ohcl-service

# Check deployment
kubectl get deployment ohcl-app

# View logs
kubectl logs -f deployment/ohcl-app
```

### 5. Access the Application

**Using Port Forwarding:**
```bash
kubectl port-forward service/ohcl-service 8080:80
```
Access at: http://localhost:8080

**Using LoadBalancer (if supported):**
```bash
kubectl get svc ohcl-service
# Use the EXTERNAL-IP from the output
```

**Using Ingress:**
If you have an ingress controller installed, update the host in `k8s/ingress.yaml` and access via the configured domain.

## Scaling

Scale the deployment:

```bash
kubectl scale deployment ohcl-app --replicas=3
```

Or update `replicas` in `k8s/deployment.yaml` and reapply.

## Updating the Application

1. Build new image:
```bash
docker build -t ohcl-app:v2 .
```

2. Update deployment:
```bash
kubectl set image deployment/ohcl-app ohcl-app=ohcl-app:v2
```

3. Or update the image in `k8s/deployment.yaml` and reapply:
```bash
kubectl apply -f k8s/deployment.yaml
kubectl rollout status deployment/ohcl-app
```

## Monitoring

### View Logs
```bash
# All pods
kubectl logs -l app=ohcl-app --tail=100

# Specific pod
kubectl logs <pod-name>

# Follow logs
kubectl logs -f deployment/ohcl-app
```

### Check Health
```bash
kubectl get pods -l app=ohcl-app
kubectl describe pod <pod-name>
```

## Troubleshooting

### Pods not starting
```bash
kubectl describe pod <pod-name>
kubectl logs <pod-name>
```

### Service not accessible
```bash
kubectl get svc ohcl-service
kubectl get endpoints ohcl-service
```

### Image pull errors
- Ensure image is pushed to registry
- Check imagePullPolicy in deployment.yaml
- Verify registry credentials if using private registry

## Cleanup

Remove all resources:

```bash
kubectl delete -f k8s/
# Or delete namespace (removes everything)
kubectl delete namespace ohcl
```

## Production Considerations

1. **Use a Container Registry**: Push images to Docker Hub, GCR, ECR, or ACR
2. **Configure Resource Limits**: Adjust in `deployment.yaml` based on your needs
3. **Enable HTTPS**: Configure TLS in ingress or use a service mesh
4. **Set up Monitoring**: Add Prometheus, Grafana, or cloud monitoring
5. **Configure Logging**: Set up centralized logging (ELK, Loki, etc.)
6. **Use Secrets**: Store sensitive configuration in Kubernetes Secrets
7. **Configure Autoscaling**: Add HorizontalPodAutoscaler for automatic scaling
8. **Backup Strategy**: Plan for data persistence if needed

## Environment Variables

You can add environment variables in `k8s/deployment.yaml`:

```yaml
env:
- name: SPRING_PROFILES_ACTIVE
  value: "production"
- name: CUSTOM_VAR
  value: "value"
```

Or use ConfigMaps and Secrets for configuration management.


