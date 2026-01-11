import { Given, When, Then } from "@badeball/cypress-cucumber-preprocessor";

let response;
let payload;

// ======================================================
// HELPERS
// ======================================================

function createUser(email, overrides = {}) {
  return cy.request({
    method: "POST",
    url: "/users/register",
    body: {
      id: overrides.id ?? 1,
      name: overrides.name ?? "Test User",
      age: overrides.age ?? 25,
      password: overrides.password ?? "1235",
      email,
      ...overrides
    },
    failOnStatusCode: false
  });
}

function createProduct(userId, product) {
  return cy.request({
    method: "POST",
    url: `/users/${userId}/products`,
    body: product,
    failOnStatusCode: false
  });
}

function apiUrl(endpoint) {
  const userId = Cypress.env("userId");
  return `/users/${userId}${endpoint}`;
}

// ======================================================
// GIVEN - UTILISATEURS
// ======================================================

Given("un utilisateur existe avec l'email {string}", (email) => {
  createUser(email);
});

Given("un utilisateur existant avec l'email {string}", (email) => {
  createUser(email, {
    name: "Existing User",
    age: 30,
    password: "password123"
  });
});

Given("je suis connecté avec l'email {string} et le mot de passe {string}", (email, password) => {
  cy.request({
    method: "POST",
    url: `/users/login?email=${email}&password=${password}`,
    failOnStatusCode: false
  }).then((res) => {
    const userId = res.body?.id;
    if (!userId) throw new Error("Login failed — userId is undefined");

    const cookies = res.headers["set-cookie"];
    if (cookies?.length > 0) {
      const sessionId = cookies[0].split(";")[0].split("=")[1];
      cy.setCookie("JSESSIONID", sessionId);
    }

    Cypress.env("userId", userId);
  });
});

Given("un payload valide contenant un id, un nom, un âge, un email et un mot de passe", () => {
  payload = {
    id: Math.floor(Math.random() * 10000),
    name: "New User",
    age: 28,
    email: `user${Date.now()}@test.com`,
    password: "securepass123"
  };
});

// ======================================================
// GIVEN - PRODUITS
// ======================================================

Given("plusieurs produits existent dans Firebase", () => {
  const userId = Cypress.env("userId");
  const products = [
    { id: 101, name: "Produit 1", price: 10.99, expiration: "2025-12-31" },
    { id: 102, name: "Produit 2", price: 20.50, expiration: "2025-11-30" },
    { id: 103, name: "Produit 3", price: 15.75, expiration: "2025-10-15" }
  ];

  products.forEach((p) => createProduct(userId, p));
});

Given("un produit avec l'id {int} existe dans Firebase", (productId) => {
  const userId = Cypress.env("userId");
  createProduct(userId, {
    id: productId,
    name: "Produit Test",
    price: 25.0,
    expiration: "2025-12-31"
  });
});

Given("un produit avec l'id {int} existe déjà", (productId) => {
  const userId = Cypress.env("userId");
  createProduct(userId, {
    id: productId,
    name: "Produit Existant",
    price: 30.0,
    expiration: "2025-12-31"
  });
});

Given("aucun produit avec l'id {int} n'existe", (productId) => {
  cy.log(`Vérification : le produit ${productId} n'existe pas`);
});

Given("un payload valide contenant un id, un nom, un prix et une date d'expiration", () => {
  payload = {
    id: Math.floor(Math.random() * 10000),
    name: "Nouveau Produit",
    price: 45.99,
    expiration: "2026-01-15"
  };
});

Given("un payload valide contenant les nouvelles valeurs", () => {
  payload = {
    name: "Produit Modifié",
    price: 55.0,
    expiration: "2026-06-30"
  };
});

// ======================================================
// WHEN - UTILISATEURS
// ======================================================

When("j'appelle l'endpoint POST {string} avec ce payload", (endpoint) => {
  cy.request({
    method: "POST",
    url: endpoint,
    body: payload,
    failOnStatusCode: false
  }).then((res) => (response = res));
});

When("j'appelle l'endpoint POST {string} avec un payload contenant le même email", (endpoint) => {
  cy.request({
    method: "POST",
    url: endpoint,
    body: {
      id: 2,
      name: "Duplicate User",
      age: 27,
      email: "test@mail.com",
      password: "password456"
    },
    failOnStatusCode: false
  }).then((res) => (response = res));
});

// ======================================================
// WHEN - PRODUITS
// ======================================================

When("j'appelle GET {string}", (endpoint) => {
  cy.request({
    method: "GET",
    url: apiUrl(endpoint),
    failOnStatusCode: false
  }).then((res) => (response = res));
});

When("j'appelle POST {string} avec ce payload", (endpoint) => {
  cy.request({
    method: "POST",
    url: apiUrl(endpoint),
    body: payload,
    failOnStatusCode: false
  }).then((res) => (response = res));
});

When("j'appelle POST {string} avec un payload contenant le même id", (endpoint) => {
  cy.request({
    method: "POST",
    url: apiUrl(endpoint),
    body: {
      id: 101,
      name: "Produit Duplicate",
      price: 10.0,
      expiration: "2025-12-31"
    },
    failOnStatusCode: false
  }).then((res) => (response = res));
});

When("j'appelle DELETE {string}", (endpoint) => {
  cy.request({
    method: "DELETE",
    url: apiUrl(endpoint),
    failOnStatusCode: false
  }).then((res) => (response = res));
});

When("j'appelle PUT {string} avec ce payload", (endpoint) => {
  cy.request({
    method: "PUT",
    url: apiUrl(endpoint),
    qs: {
      name: payload.name,
      price: payload.price,
      expiration_date: payload.expiration
    },
    failOnStatusCode: false
  }).then((res) => (response = res));
});

// ======================================================
// THEN - ASSERTIONS
// ======================================================

Then("la réponse doit avoir un code {int}", (statusCode) => {
  expect(response.status).to.eq(statusCode);
});

Then("la réponse doit contenir une liste de produits", () => {
  expect(response.body).to.be.an("array").and.not.be.empty;
});

Then("la réponse doit contenir les informations du produit", () => {
  expect(response.body).to.include.all.keys("id", "name", "price");
});

Then("l'utilisateur doit être enregistré dans Firebase", () => {
  expect(response.status).to.eq(200);
});

Then("le message d'erreur doit indiquer que l'email est déjà utilisé", () => {
  expect(response.status).to.eq(409);
});

Then("le produit doit être enregistré dans Firebase", () => {
  const userId = Cypress.env("userId");
  cy.request({
    method: "GET",
    url: `/users/${userId}/products/global`,
    failOnStatusCode: false
  }).then((res) => {
    expect(res.body.some((p) => p.id === payload.id)).to.be.true;
  });
});

Then("le produit doit être supprimé de Firebase", () => {
  const userId = Cypress.env("userId");
  cy.request({
    method: "GET",
    url: `/users/${userId}/products/global`,
    failOnStatusCode: false
  }).then((res) => {
    expect(res.body.some((p) => p.id === 101)).to.be.false;
  });
});

Then("les informations du produit doivent être mises à jour dans Firebase", () => {
  const userId = Cypress.env("userId");
  cy.request({
    method: "GET",
    url: `/users/${userId}/products/101`,
    failOnStatusCode: false
  }).then((res) => {
    expect(res.body.name).to.eq(payload.name);
    expect(res.body.price).to.eq(payload.price);
  });
});
