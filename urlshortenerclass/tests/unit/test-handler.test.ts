import { UrlShortener } from '../../app'; // adjust if app.ts is elsewhere
import { mockClient } from 'aws-sdk-client-mock';
import {
  DynamoDBDocumentClient,
  PutCommand,
  GetCommand
} from '@aws-sdk/lib-dynamodb';
import { APIGatewayProxyEvent } from 'aws-lambda';

const ddbMock = mockClient(DynamoDBDocumentClient);

beforeEach(() => {
  ddbMock.reset();
  process.env.TABLE_NAME = 'test-url-shortener';
  process.env.AWS_REGION = 'us-east-1';
});

const baseEvent: Partial<APIGatewayProxyEvent> = {
  headers: { Host: 'test.com' },
  requestContext: {
    path: '/urlshortener',
    stage: 'Prod',
  } as any,
  isBase64Encoded: false,
  multiValueHeaders: {},
  multiValueQueryStringParameters: {},
  queryStringParameters: null,
  stageVariables: null,
  resource: '/urlshortener',
};

describe('UrlShortener handler tests', () => {
  const shortener = UrlShortener.getInstance();

  it('should create a short URL on POST', async () => {
    ddbMock.on(PutCommand).resolves({});

    const event = {
      ...baseEvent,
      httpMethod: 'POST',
      body: JSON.stringify({ url: 'https://example.com' }),
    } as unknown as APIGatewayProxyEvent;

    const result = await shortener.handle(event);
    const body = JSON.parse(result.body || '{}');

    expect(result.statusCode).toBe(200);
    expect(body.shortUrl).toMatch(/^https:\/\/test.com\/Prod\/[a-zA-Z0-9]{6}$/);
    expect(ddbMock).toHaveReceivedCommand(PutCommand);
  });

  it('should return 400 for invalid POST body', async () => {
    const event = {
      ...baseEvent,
      httpMethod: 'POST',
      body: JSON.stringify({ wrongField: 'bad' }),
    } as unknown as APIGatewayProxyEvent;

    const result = await shortener.handle(event);

    expect(result.statusCode).toBe(400);
    expect(result.body).toContain('Invalid URL');
  });

  it('should return 400 if shortId missing in GET', async () => {
    const event = {
      ...baseEvent,
      httpMethod: 'GET',
      pathParameters: null,
      body: null,
    } as unknown as APIGatewayProxyEvent;

    const result = await shortener.handle(event);
    expect(result.statusCode).toBe(400);
    expect(result.body).toContain('Short ID not provided');
  });

  it('should return 404 if shortId not found in DB', async () => {
    ddbMock.on(GetCommand).resolves({ Item: undefined });

    const event = {
      ...baseEvent,
      httpMethod: 'GET',
      pathParameters: { shortId: 'notfound' },
      body: null,
    } as unknown as APIGatewayProxyEvent;

    const result = await shortener.handle(event);
    expect(result.statusCode).toBe(404);
    expect(result.body).toContain('Short URL not found');
  });

  it('should redirect to longUrl if shortId is valid', async () => {
    const longUrl = 'https://example.com/original';
    ddbMock.on(GetCommand).resolves({ Item: { shortId: 'abc123', longUrl } });

    const event = {
      ...baseEvent,
      httpMethod: 'GET',
      pathParameters: { shortId: 'abc123' },
      body: null,
    } as unknown as APIGatewayProxyEvent;

    const result = await shortener.handle(event);
    expect(result.statusCode).toBe(301);
    expect(result.headers?.Location).toBe(longUrl);
  });

  it('should return 405 on unsupported method', async () => {
    const event = {
      ...baseEvent,
      httpMethod: 'PUT',
      body: null,
    } as unknown as APIGatewayProxyEvent;

    const result = await shortener.handle(event);
    expect(result.statusCode).toBe(405);
    expect(result.body).toContain('Method not allowed');
  });

  it('should handle internal errors with 500', async () => {
    const event = {
      ...baseEvent,
      httpMethod: 'POST',
      body: 'invalid-json',
    } as unknown as APIGatewayProxyEvent;

    const result = await shortener.handle(event);
    expect(result.statusCode).toBe(500);
    expect(result.body).toContain('internal server error');
  });
});
