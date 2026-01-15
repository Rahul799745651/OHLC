# OHCL Application Deployment Script for PowerShell
# Usage: .\deploy.ps1 [build|deploy|delete|status]

param(
    [Parameter(Position=0)]
    [ValidateSet("build", "deploy", "delete", "status", "port-forward", "pf")]
    [string]$Action = "help"
)

$NAMESPACE = "ohcl"
$APP_NAME = "ohcl-app"
$IMAGE_NAME = "ohcl-app"
$IMAGE_TAG = "latest"

function Write-Info {
    param([string]$Message)
    Write-Host "[INFO] $Message" -ForegroundColor Blue
}

function Write-Success {
    param([string]$Message)
    Write-Host "[SUCCESS] $Message" -ForegroundColor Green
}

function Write-Warning {
    param([string]$Message)
    Write-Host "[WARNING] $Message" -ForegroundColor Yellow
}

function Build-Image {
    Write-Info "Building Docker image..."
    docker build -t "${IMAGE_NAME}:${IMAGE_TAG}" .
    if ($LASTEXITCODE -eq 0) {
        Write-Success "Docker image built successfully: ${IMAGE_NAME}:${IMAGE_TAG}"
    } else {
        Write-Error "Failed to build Docker image"
        exit 1
    }
}

function Deploy-K8s {
    Write-Info "Deploying to Kubernetes..."
    
    # Create namespace if it doesn't exist
    kubectl create namespace $NAMESPACE --dry-run=client -o yaml | kubectl apply -f -
    
    # Apply all manifests
    kubectl apply -f k8s/namespace.yaml
    kubectl apply -f k8s/deployment.yaml
    kubectl apply -f k8s/service.yaml
    
    # Wait for deployment
    Write-Info "Waiting for deployment to be ready..."
    kubectl wait --for=condition=available --timeout=300s deployment/$APP_NAME -n $NAMESPACE
    
    Write-Success "Deployment completed!"
    Write-Info "Checking status..."
    kubectl get pods -n $NAMESPACE -l app=$APP_NAME
}

function Delete-K8s {
    Write-Warning "Deleting Kubernetes resources..."
    kubectl delete -f k8s/ --ignore-not-found=true
    Write-Success "Resources deleted"
}

function Get-Status {
    Write-Info "Deployment Status:"
    Write-Host ""
    Write-Host "=== Pods ===" -ForegroundColor Cyan
    kubectl get pods -n $NAMESPACE -l app=$APP_NAME 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "No pods found"
    }
    Write-Host ""
    Write-Host "=== Services ===" -ForegroundColor Cyan
    kubectl get svc -n $NAMESPACE 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "No services found"
    }
    Write-Host ""
    Write-Host "=== Deployments ===" -ForegroundColor Cyan
    kubectl get deployment -n $NAMESPACE 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "No deployments found"
    }
}

function Start-PortForward {
    Write-Info "Setting up port forwarding..."
    Write-Info "Access the application at: http://localhost:8080"
    kubectl port-forward -n $NAMESPACE service/ohcl-service 8080:80
}

# Main script logic
switch ($Action) {
    "build" {
        Build-Image
    }
    "deploy" {
        Deploy-K8s
    }
    "delete" {
        Delete-K8s
    }
    "status" {
        Get-Status
    }
    { $_ -in "port-forward", "pf" } {
        Start-PortForward
    }
    default {
        Write-Host "Usage: .\deploy.ps1 [build|deploy|delete|status|port-forward]"
        Write-Host ""
        Write-Host "Commands:"
        Write-Host "  build        - Build Docker image"
        Write-Host "  deploy       - Deploy to Kubernetes"
        Write-Host "  delete       - Delete Kubernetes resources"
        Write-Host "  status       - Show deployment status"
        Write-Host "  port-forward - Forward port 8080 to access the app"
    }
}


