# urlshortenerclass-sam

This project contains source code and supporting files for a serverless application that you can deploy with the SAM CLI. It includes the following files and folders.

app.ts - Code for the application's Lambda function written in TypeScript.

events - Invocation events that you can use to invoke the function.

urlshortenerclass/tests - Unit tests for the application code.

template.yaml - A template that defines the application's AWS resources.

The application uses several AWS resources, including Lambda functions and an API Gateway API. These resources are defined in the template.yaml file in this project. You can update the template to add AWS resources through the same deployment process that updates your application code.

If you prefer to use an integrated development environment (IDE) to build and test your application, you can use the AWS Toolkit.
The AWS Toolkit is an open source plug-in for popular IDEs that uses the SAM CLI to build and deploy serverless applications on AWS. The AWS Toolkit also adds a simplified step-through debugging experience for Lambda function code. See the following links to get started.

CLion

GoLand

IntelliJ

WebStorm

Rider

PhpStorm

PyCharm

RubyMine

DataGrip

VS Code

Visual Studio



Deploy the sample application
The Serverless Application Model Command Line Interface (SAM CLI) is an extension of the AWS CLI that adds functionality for building and testing Lambda applications. It uses Docker to run your functions in an Amazon Linux environment that matches Lambda. It can also emulate your application's build environment and API.

# To use the SAM CLI, you need the following tools.

SAM CLI - Install the SAM CLI

Node.js - Install Node.js 22, including the NPM package management tool.

Docker - Install Docker community edition


# To build and deploy your application for the first time, run the following in your shell:

            sam build

            sam deploy --guided

The first command will build the source of your application. The second command will package and deploy your application to AWS, with a series of prompts:

Stack Name: The name of the stack to deploy to CloudFormation. This should be unique to your account and region, and a good starting point would be something matching your project name.

AWS Region: The AWS region you want to deploy your app to.

Confirm changes before deploy: If set to yes, any change sets will be shown to you before execution for manual review. If set to no, the AWS SAM CLI will automatically deploy application changes.

Allow SAM CLI IAM role creation: Many AWS SAM templates, including this example, create AWS IAM roles required for the AWS Lambda function(s) included to access AWS services. By default, these are scoped down to minimum required permissions. To deploy an AWS CloudFormation stack which creates or modifies IAM roles, the CAPABILITY_IAM value for capabilities must be provided. If permission isn't provided through this prompt, to deploy this example you must explicitly pass --capabilities CAPABILITY_IAM to the sam deploy command.

Save arguments to samconfig.toml: If set to yes, your choices will be saved to a configuration file inside the project, so that in the future you can just re-run sam deploy without parameters to deploy changes to your application.

You can find your API Gateway Endpoint URL in the output values displayed after deployment.

Use the SAM CLI to build and test locally
Build your application with the sam build command.

The SAM CLI installs dependencies defined in url-shortener/package.json, compiles TypeScript with esbuild, creates a deployment package, and saves it in the .aws-sam/build folder.

Test a single function by invoking it directly with a test event. An event is a JSON document that represents the input that the function receives from the event source. Test events are included in the events folder in this project.

Run functions locally and invoke them with the sam local invoke command.

The SAM CLI can also emulate your application's API. Use the sam local start-api to run the API locally on port 3000.

The SAM CLI reads the application template to determine the API's routes and the functions that they invoke. Edit the file by adding below. It will DDb table and API gateWay

# Add a resource to your application

              Resources:
                UrlShortenerTable:
                  Type: AWS::Serverless::SimpleTable
                  Properties:
                    PrimaryKey:
                      Name: shortId
                      Type: String
                    ProvisionedThroughput:
                      ReadCapacityUnits: 1
                      WriteCapacityUnits: 1
                    TableName: url-shortener-table

                UrlShortenerFunction:
                  Type: AWS::Serverless::Function
                  Properties:
                    Handler: dist/app.handler
                    CodeUri: urlshortenerclass/
                    Environment:
                      Variables:
                        TABLE_NAME: !Ref UrlShortenerTable
                    Events:
                      Shorten:
                        Type: Api
                        Properties:
                          Path: /urlshortenerclass
                          Method: POST
                          RestApiId: !Ref UrlShortenerApi

                      Redirect:
                        Type: Api
                        Properties:
                          Path: /{shortId}
                          Method: GET
                          RestApiId: !Ref UrlShortenerApi

                    Policies:
                      - DynamoDBCrudPolicy:
                          TableName: !Ref UrlShortenerTable

                UrlShortenerApi:
                  Type: AWS::Serverless::Api
                  Properties:
                    StageName: Prod
                    DefinitionBody:
                      swagger: "2.0"
                      info:
                        title: "URL Shortener API"
                      paths:
                        /urlshortenerclass:
                          post:
                            x-amazon-apigateway-integration:
                              httpMethod: POST
                              type: aws_proxy
                              uri: !Sub "arn:${AWS::Partition}:apigateway:${AWS::Region}:lambda:path/2015-03-31/functions/${UrlShortenerFunction.Arn}/invocations"
                        "/{shortId}":
                          get:
                            x-amazon-apigateway-integration:
                              httpMethod: POST
                              type: aws_proxy
                              uri: !Sub "arn:${AWS::Partition}:apigateway:${AWS::Region}:lambda:path/2015-03-31/functions/${UrlShortenerFunction.Arn}/invocations"

The application template uses AWS Serverless Application Model (AWS SAM) to define application resources. AWS SAM is an extension of AWS CloudFormation with a simpler syntax for configuring common serverless application resources such as functions, triggers, and APIs. For resources not included in the SAM specification, you can use standard AWS CloudFormation resource types.

To simplify troubleshooting, SAM CLI has a command called sam logs. sam logs lets you fetch logs generated by your deployed Lambda function from the command line. In addition to printing the logs on the terminal, this command has several nifty features to help you quickly find the bug.

NOTE: This command works for all AWS Lambda functions; not just the ones you deploy using SAM.

You can find more information and examples about filtering Lambda function logs in the SAM CLI Documentation. 