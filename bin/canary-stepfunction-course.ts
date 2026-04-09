#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { VersioningDemoStack } from '../lib/versioning-demo-stack';

const app = new cdk.App();

new VersioningDemoStack(app, 'VersioningDemoStack', {})