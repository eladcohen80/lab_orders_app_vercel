import homeImage from '../assets/home-lab.jpg';
import { useEffect, useState } from 'react';
import { getOrders, shortenProductNames } from '../services/orderService';
import type { Order } from '../types/Order';
import './HomePage.css';

export default function HomePage() {
  const [isAuthenticated] = useState(() => Boolean(localStorage.getItem('token')));
  const [pendingOrders, setPendingOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(isAuthenticated);
  const [error, setError] = useState('');
  const [shortNames, setShortNames] = useState<Map<string, string>>(new Map());
  const [shorteningError, setShorteningError] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      return;
    }

    let isActive = true;
    void getOrders()
      .then(async (orders) => {
        const pending = orders.filter((order) => order.status === 'pending');
        if (isActive) {
          setPendingOrders(pending);
          setIsLoading(false);
        }

        const names = [...new Set(pending.map((order) => order.description))];
        try {
          for (let i = 0; i < names.length && isActive; i += 20) {
            const batch = names.slice(i, i + 20);
            const shortened = await shortenProductNames(batch);
            if (isActive) {
              setShortNames((previous) => {
                const next = new Map(previous);
                batch.forEach((name, index) => next.set(name, shortened[index]));
                return next;
              });
            }
          }
        } catch (shortenError) {
          console.error('Failed to shorten pending product names:', shortenError);
          if (isActive) {
            setShorteningError(true);
          }
        }
      })
      .catch((loadError: unknown) => {
        if (isActive) {
          setError(loadError instanceof Error ? loadError.message : 'Failed to load orders.');
        }
      })
      .finally(() => {
        if (isActive) {
          setIsLoading(false);
        }
      });

    return () => {
      isActive = false;
    };
  }, [isAuthenticated]);

  return (
    <div className="home-page">
      <div className="home-intro">
        <h1>Welcome to the Lab Orders Management System</h1>
        <p>Use the navigation bar to manage orders, suppliers, and products.</p>
      </div>
      <img src={homeImage} alt="Laboratory equipment" className="home-image" />
      <section className="pending-orders" aria-labelledby="pending-orders-title" dir="ltr">
        <h2 id="pending-orders-title">Pending Orders</h2>
        {!isAuthenticated ? (
          <p>Sign in to view orders that have not arrived yet.</p>
        ) : isLoading ? (
          <p role="status">Loading orders...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : pendingOrders.length > 0 ? (
          <>
            {shorteningError && <p role="status">Some product names could not be shortened; original names are shown instead.</p>}
            <ul>
              {pendingOrders.map((order) => (
                <li key={order.order_id ?? `${order.description}-${order.order_date}`}>
                  <span title={order.description}>{shortNames.get(order.description) ?? order.description}</span>
                  {' '}was ordered on {new Date(order.order_date).toLocaleDateString('en-GB')} and has not arrived yet.
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>No orders are pending delivery.</p>
        )}
      </section>
    </div>
  );
}
