import * as cdk from 'aws-cdk-lib';
import { CfnOutput } from 'aws-cdk-lib';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { Runtime } from 'aws-cdk-lib/aws-lambda';
import {
  CfnStateMachineAlias,
  CfnStateMachineVersion,
  DefinitionBody,
  StateMachine,
} from 'aws-cdk-lib/aws-stepfunctions';
import { Construct } from 'constructs';
import path from 'path';

export class VersioningDemoStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // --- Lambda function ---
    const helloFunction = new NodejsFunction(this, 'HelloFunction', {
      entry: path.join(__dirname, '../lambda/hello.ts'),
      runtime: Runtime.NODEJS_20_X,
      handler: 'handler',
      bundling: {
        minify: true,
        sourceMap: true,
        externalModules: ['aws-sdk'],
      },
    });

    // --- State Machine ---
    const stateMachine = new StateMachine(this, 'VersioningDemoSM', {
      stateMachineName: 'VersioningDemoStateMachine',
      definitionBody: DefinitionBody.fromFile('statemachine/versioning-demo.asl.json'),
      definitionSubstitutions: {
        HelloFunctionArn: helloFunction.functionArn,
      },
    });

    helloFunction.grantInvoke(stateMachine);

    // --- Version: snapshot inmutable de la revisión actual ---
    // Cada deploy que cambie la definición crea una nueva versión.
    // RETAIN para no borrar versiones anteriores (ejecuciones en curso las usan).
    const version = new CfnStateMachineVersion(this, 'SMVersion', {
      stateMachineArn: stateMachine.stateMachineArn,
      stateMachineRevisionId: stateMachine.stateMachineRevisionId,
    });
    version.applyRemovalPolicy(cdk.RemovalPolicy.RETAIN);

    // --- Alias "prod": apunta a la versión actual ---
    // deploymentPreference controla cómo se mueve el tráfico a la nueva versión.
    // Opciones: ALL_AT_ONCE, LINEAR, CANARY
    const alias = new CfnStateMachineAlias(this, 'SMProdAlias', {
      name: 'prod',
      deploymentPreference: {
        type: 'ALL_AT_ONCE', // Cambia a LINEAR o CANARY para despliegue gradual
        stateMachineVersionArn: version.ref,
        // Para LINEAR/CANARY descomenta:
        // alarms: ['MyAlarmName'],
        // interval: 1,       // minutos entre incrementos
        // percentage: 20,    // % de tráfico por incremento
      },
    });

    // --- Outputs ---
    new CfnOutput(this, 'StateMachineArn', {
      value: stateMachine.stateMachineArn,
      description: 'ARN de la state machine (latest)',
    });

    new CfnOutput(this, 'VersionArn', {
      value: version.ref,
      description: 'ARN de la versión actual',
    });

    new CfnOutput(this, 'AliasArn', {
      value: alias.attrArn,
      description: 'ARN del alias prod (usar este para ejecutar)',
    });
  }
}
