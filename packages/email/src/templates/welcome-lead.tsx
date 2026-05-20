import * as React from 'react';
import { Body, Container, Head, Heading, Html, Preview, Text } from '@react-email/components';

interface WelcomeLeadEmailProps {
  leadName: string;
  tenantName: string;
  vehicleInterest?: string;
}

export function WelcomeLeadEmail({ leadName, tenantName, vehicleInterest }: WelcomeLeadEmailProps) {
  return (
    <Html lang="pt-BR">
      <Head />
      <Preview>Recebemos seu interesse na {tenantName}</Preview>
      <Body style={{ fontFamily: 'Arial, sans-serif', backgroundColor: '#f8fafc' }}>
        <Container style={{ backgroundColor: '#ffffff', padding: '32px', borderRadius: '12px' }}>
          <Heading>Olá, {leadName}!</Heading>
          <Text>Obrigado pelo seu contato com a {tenantName}.</Text>
          {vehicleInterest ? (
            <Text>Recebemos seu interesse em: <strong>{vehicleInterest}</strong>.</Text>
          ) : null}
          <Text>Um consultor entrará em contato em breve para te ajudar.</Text>
        </Container>
      </Body>
    </Html>
  );
}
