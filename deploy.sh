#!/bin/bash

# OHCL Application Deployment Script
# Usage: ./deploy.sh [build|deploy|delete|status]

set -e

NAMESPACE="ohcl"
APP_NAME="ohcl-app"
IMAGE_NAME="ohcl-app"
IMAGE_TAG="latest"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

function print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

function print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

function print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

function build_image() {
    print_info "Building Docker image..."
    docker build -t ${IMAGE_NAME}:${IMAGE_TAG} .
    print_success "Docker image built successfully: ${IMAGE_NAME}:${IMAGE_TAG}"
}

function deploy_k8s() {
    print_info "Deploying to Kubernetes..."
    
    # Create namespace if it doesn't exist
    kubectl create namespace ${NAMESPACE} --dry-run=client -o yaml | kubectl apply -f -
    
    # Apply all manifests
    kubectl apply -f k8s/namespace.yaml
    kubectl apply -f k8s/deployment.yaml
    kubectl apply -f k8s/service.yaml
    
    # Wait for deployment
    print_info "Waiting for deployment to be ready..."
    kubectl wait --for=condition=available --timeout=300s deployment/${APP_NAME} -n ${NAMESPACE} || true
    
    print_success "Deployment completed!"
    print_info "Checking status..."
    kubectl get pods -n ${NAMESPACE} -l app=${APP_NAME}
}

function delete_k8s() {
    print_warning "Deleting Kubernetes resources..."
    kubectl delete -f k8s/ --ignore-not-found=true
    print_success "Resources deleted"
}

function status() {
    print_info "Deployment Status:"
    echo ""
    echo "=== Pods ==="
    kubectl get pods -n ${NAMESPACE} -l app=${APP_NAME} 2>/dev/null || echo "No pods found"
    echo ""
    echo "=== Services ==="
    kubectl get svc -n ${NAMESPACE} 2>/dev/null || echo "No services found"
    echo ""
    echo "=== Deployments ==="
    kubectl get deployment -n ${NAMESPACE} 2>/dev/null || echo "No deployments found"
}

function port_forward() {
    print_info "Setting up port forwarding..."
    print_info "Access the application at: http://localhost:8080"
    kubectl port-forward -n ${NAMESPACE} service/ohcl-service 8080:80
}

# Main script logic
case "$1" in
    build)
        build_image
        ;;
    deploy)
        deploy_k8s
        ;;
    delete)
        delete_k8s
        ;;
    status)
        status
        ;;
    port-forward|pf)
        port_forward
        ;;
    *)
        echo "Usage: $0 {build|deploy|delete|status|port-forward}"
        echo ""
        echo "Commands:"
        echo "  build        - Build Docker image"
        echo "  deploy       - Deploy to Kubernetes"
        echo "  delete       - Delete Kubernetes resources"
        echo "  status       - Show deployment status"
        echo "  port-forward - Forward port 8080 to access the app"
        exit 1
        ;;
esac


