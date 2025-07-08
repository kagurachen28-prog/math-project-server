#!/bin/bash

echo "🚀 Setting up @iamtouchskyer/math-project-types in server project"

# Check if GITHUB_TOKEN is set
if [ -z "$GITHUB_TOKEN" ]; then
    echo "❌ GITHUB_TOKEN is not set!"
    echo ""
    echo "Please follow these steps:"
    echo "1. Create a GitHub Personal Access Token at:"
    echo "   https://github.com/settings/tokens/new"
    echo ""
    echo "2. Select scopes: read:packages"
    echo ""
    echo "3. Export the token:"
    echo "   export GITHUB_TOKEN=your_token_here"
    echo ""
    echo "4. Run this script again"
    exit 1
fi

echo "✅ GITHUB_TOKEN is set"

# Install the package
echo "📦 Installing @iamtouchskyer/math-project-types..."
npm install @iamtouchskyer/math-project-types

if [ $? -eq 0 ]; then
    echo "✅ Successfully installed!"
    echo ""
    echo "You can now use the types in your code:"
    echo ""
    echo "import { User, ApiResponse } from '@iamtouchskyer/math-project-types';"
else
    echo "❌ Installation failed. Please check your GITHUB_TOKEN and try again."
fi